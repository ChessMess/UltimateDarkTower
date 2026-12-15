/**
 * creator.test.ts — the creator_* tools and udt-creator:// resources through a real MCP
 * client/server pair, so the SDK's JSON Schema input and output validation is exercised too.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { goldenFull } from '@udtc/engine';

import { registerCreatorTools } from './creator.js';
import { createHarness, type Harness } from '../test-support/mcpHarness.js';

describe('creator tools over MCP', () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness((server) => registerCreatorTools(server));
  });
  afterAll(async () => {
    await h.close();
  });

  const call = async (name: string, args: Record<string, unknown>) =>
    (await h.client.callTool({ name, arguments: args })) as {
      isError?: boolean;
      structuredContent?: Record<string, unknown>;
      content: Array<{ type: string; text?: string }>;
    };

  it('lists the four tools as read-only, with doc required where the tool takes one', async () => {
    const { tools } = await h.client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      'creator_get_doc',
      'creator_list_reference',
      'creator_simulate',
      'creator_validate',
    ]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
    const validate = tools.find((t) => t.name === 'creator_validate')!;
    expect(validate.inputSchema.required).toContain('doc');
    expect(validate.outputSchema).toBeDefined();
  });

  it('validate: goldenFull is allOk, with structured output and the same JSON as text', async () => {
    const r = await call('creator_validate', { doc: goldenFull });
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent?.allOk).toBe(true);
    expect(JSON.parse(r.content[0].text!)).toEqual(r.structuredContent);
  });

  it('validate: a missing doc is rejected', async () => {
    const r = await h.callTool('creator_validate', {});
    expect(r.isError).toBe(true);
  });

  it('simulate: goldenFull reaches a terminal outcome', async () => {
    const r = await call('creator_simulate', { doc: goldenFull, playerCount: 2 });
    expect(['won', 'lost', 'ended']).toContain(r.structuredContent?.outcome);
  });

  // Broken copies of goldenFull, one per failure the LLM must be able to see and fix.
  type Doc = {
    setup: { selections: Record<string, unknown> };
    graph: { nodes: Array<{ id: string; kind: string; wires?: { out?: string[] } }> };
  };
  const broken = (mutate: (d: Doc) => void): Doc => {
    const d = structuredClone(goldenFull) as Doc;
    mutate(d);
    return d;
  };
  const badRef = broken((d) => (d.setup.selections.adversaryId = 'no-such-adversary'));
  const orphan = broken((d) =>
    d.graph.nodes.push({ id: 'n-orphan', kind: 'action.banner', wires: { out: [] } }),
  );
  // A Creator-only kind (validates, but the engine has no implementation) on the start path.
  const creatorOnly = broken((d) => {
    d.graph.nodes[0].wires = { out: ['n-ally'] };
    d.graph.nodes.push({
      id: 'n-ally',
      kind: 'lifecycle.selectAlly',
      wires: { out: ['n-selecthero'] },
    });
  });

  it('validate: a bad reference fails L2 and an orphan node fails L3', async () => {
    const l2 = (await call('creator_validate', { doc: badRef })).structuredContent!;
    expect(l2.allOk).toBe(false);
    expect(JSON.stringify(l2.l2)).toMatch(/no-such-adversary/);
    const l3 = (await call('creator_validate', { doc: orphan })).structuredContent!;
    expect(l3.allOk).toBe(false);
    expect((l3.l3 as { ok: boolean }).ok).toBe(false);
  });

  it('simulate: a Creator-only node kind faults, and the result still matches outputSchema', async () => {
    const r = await call('creator_simulate', { doc: creatorOnly });
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent?.outcome).toBe('fault');
    expect(typeof r.structuredContent?.fault).toBe('string');
  });

  it('simulate: invalid documents return promptly instead of hanging the server', async () => {
    for (const doc of [{}, badRef, orphan]) {
      const r = await call('creator_simulate', { doc });
      expect(r.isError).toBeFalsy();
      expect(r.structuredContent?.outcome).toBeDefined();
    }
  }, 5000);

  it('list_reference: rejects an unknown kind and lists adversaries', async () => {
    expect((await h.callTool('creator_list_reference', { kind: 'dragons' })).isError).toBe(true);
    const r = await call('creator_list_reference', { kind: 'adversaries' });
    expect((r.structuredContent?.items as unknown[]).length).toBeGreaterThan(0);
  });

  it('creator_get_doc returns the same documents as the resources', async () => {
    for (const [name, uri] of [
      ['example', 'udt-creator://examples/golden'],
      ['node-catalog', 'udt-creator://node-catalog'],
      ['schema', 'udt-creator://schema'],
    ]) {
      const tool = await call('creator_get_doc', { name });
      const res = await h.client.readResource({ uri });
      expect(tool.content[0].text).toBe((res.contents[0] as { text: string }).text);
    }
    expect(
      JSON.parse((await call('creator_get_doc', { name: 'example' })).content[0].text!),
    ).toEqual(goldenFull);
  });

  it('serves the schema, node catalog and golden example', async () => {
    for (const uri of [
      'udt-creator://schema',
      'udt-creator://node-catalog',
      'udt-creator://examples/golden',
    ]) {
      const r = await h.client.readResource({ uri });
      expect((r.contents[0] as { text: string }).text.length).toBeGreaterThan(1000);
    }
  });
});
