import { describe, it, expect } from 'vitest';
import { goldenFull } from '@udtc/engine';
import {
  validateTool,
  simulateTool,
  listReferenceTool,
  creatorTools,
  newScenarioTool,
  loadScenarioTool,
  getScenarioTool,
  patchScenarioTool,
  exportScenarioTool,
  editScenario,
  needsAutoLayout,
  type CoreDoc,
} from '../src/tools';

describe('creator tool definitions', () => {
  it('validate: goldenFull passes all four layers; a broken copy reports an L1 error', () => {
    const ok = validateTool.run({}, goldenFull);
    expect(ok.allOk).toBe(true);
    expect(ok.l4.ok).toBe(true);
    const bad = validateTool.run({}, { ...(goldenFull as object), meta: undefined });
    expect(bad.allOk).toBe(false);
    expect(bad.l1.errors.length).toBeGreaterThan(0);
  });

  it('simulate: goldenFull reaches a terminal outcome, deterministically', () => {
    const a = simulateTool.run({}, goldenFull);
    expect(['won', 'lost', 'ended']).toContain(a.outcome);
    expect(simulateTool.run({}, goldenFull)).toEqual(a);
  });

  it('list_reference: ids come from the reference layer and node kinds from the schema', () => {
    const heroes = listReferenceTool.run({ kind: 'heroes' }).items as { id: string }[];
    expect(heroes.length).toBeGreaterThan(0);
    expect(heroes[0]).toHaveProperty('id');
    const adv = listReferenceTool.run({ kind: 'adversaries' }).items as { id: string }[];
    expect(adv.length).toBeGreaterThan(0);
    expect(listReferenceTool.run({ kind: 'nodeKinds' }).items).toContain('lifecycle.gameStart');
  });

  it('every definition has a unique creator_ name and object schemas', () => {
    const names = creatorTools.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of creatorTools) {
      expect(t.name).toMatch(/^creator_[a-z_]+$/);
      expect(t.inputSchema.type).toBe('object');
      expect(t.outputSchema.type).toBe('object');
    }
  });
});

describe('draft tool definitions', () => {
  const annexOps = [
    {
      op: 'replace' as const,
      path: '/library/dungeons/azkol-vault-dungeon/rooms/0/exits/S',
      value: 'door',
    },
    {
      op: 'add' as const,
      path: '/library/dungeons/azkol-vault-dungeon/rooms/-',
      value: {
        id: 'vault-annex',
        cell: { col: 0, row: 1 },
        exits: { N: 'door', E: 'wall', S: 'wall', W: 'wall' },
      },
    },
  ];

  it('new: scaffold with only a title validates; scaffold without a title is refused', () => {
    const { doc, result } = newScenarioTool.run({ title: 'Test' });
    expect(result.allOk).toBe(true);
    expect((doc.meta as { title: string }).title).toBe('Test');
    expect(() => newScenarioTool.run({})).toThrow(/title/);
  });

  it('new: from example is a dungeon-synced copy of goldenFull that validates', () => {
    const { doc, result } = newScenarioTool.run({ from: 'example' });
    expect(result.allOk).toBe(true);
    expect(doc).not.toBe(goldenFull);
  });

  it('load: accepts the current schema version and refuses others', () => {
    expect(loadScenarioTool.run({}, goldenFull).result.allOk).toBe(true);
    expect(() =>
      loadScenarioTool.run({}, { ...(goldenFull as object), schemaVersion: '0.4.0' }),
    ).toThrow(/0\.4\.0/);
    expect(() => loadScenarioTool.run({}, 'not a doc')).toThrow(/schemaVersion/);
  });

  it('get: whole doc or a pointer', () => {
    expect(getScenarioTool.run({}, goldenFull).value).toBe(goldenFull);
    expect(getScenarioTool.run({ pointer: '/graph/entry' }, goldenFull).value).toBe(
      (goldenFull as CoreDoc).graph.entry,
    );
  });

  it('patch: runs dungeon sync after the patch, and reports needsAutoLayout', () => {
    const { doc, result } = patchScenarioTool.run({ ops: annexOps }, goldenFull);
    expect(result.allOk).toBe(true);
    expect(doc.graph.nodes.some((n) => n.id === 'n-droom-azkol-vault-dungeon-vault-annex')).toBe(
      true,
    );
    // The generated room gets a position, so the layout survives.
    expect(result.needsAutoLayout).toBe(needsAutoLayout(doc));
    const added = patchScenarioTool.run(
      {
        ops: [{ op: 'add', path: '/graph/nodes/-', value: { id: 'n-new', kind: 'action.banner' } }],
      },
      goldenFull,
    );
    expect(added.result.needsAutoLayout).toBe(true);
  });

  it('patch: a failing op throws and changes nothing', () => {
    const before = structuredClone(goldenFull);
    expect(() =>
      patchScenarioTool.run({ ops: [{ op: 'remove', path: '/no/such/path' }] }, goldenFull),
    ).toThrow();
    expect(goldenFull).toEqual(before);
  });

  it('editScenario equals patch-then-sync; export is gated on allOk', () => {
    expect(editScenario(goldenFull as CoreDoc, annexOps).graph.nodes.length).toBeGreaterThan(
      (goldenFull as CoreDoc).graph.nodes.length,
    );
    expect(exportScenarioTool.run({}, goldenFull).filename).toMatch(/\.json$/);
    const broken = { ...(goldenFull as object), meta: undefined };
    expect(() => exportScenarioTool.run({}, broken)).toThrow(/does not validate/);
  });
});

describe('needsAutoLayout (the Creator import rule)', () => {
  const nodes = [
    { id: 'a', kind: 'x' },
    { id: 'b', kind: 'x' },
  ];
  it('is true when any node lacks a position, false when all have one', () => {
    expect(needsAutoLayout({ meta: {}, graph: { entry: 'a', nodes } })).toBe(true);
    expect(
      needsAutoLayout({
        meta: { layout: { positions: { a: { x: 0, y: 0 } } } },
        graph: { entry: 'a', nodes },
      }),
    ).toBe(true);
    expect(
      needsAutoLayout({
        meta: { layout: { positions: { a: { x: 0, y: 0 }, b: { x: 1, y: 1 } } } },
        graph: { entry: 'a', nodes },
      }),
    ).toBe(false);
  });
  it('tolerates a document with no graph (a bad import)', () => {
    expect(needsAutoLayout({})).toBe(false);
  });
});

describe('malformed documents reach validation instead of throwing', () => {
  const golden = () => structuredClone(goldenFull) as CoreDoc;
  it('patch: removing /meta, adding a null node, or breaking library.dungeons returns validation errors', () => {
    for (const ops of [
      [{ op: 'remove' as const, path: '/meta' }],
      [{ op: 'add' as const, path: '/graph/nodes/-', value: null }],
      [{ op: 'replace' as const, path: '/library/dungeons/azkol-vault-dungeon/rooms', value: 7 }],
    ]) {
      const { result } = patchScenarioTool.run({ ops }, golden());
      expect(result.allOk, JSON.stringify(ops)).toBe(false);
    }
  });
  it('needsAutoLayout: non-object positions or nodes, and inherited keys, never throw', () => {
    const nodes = [{ id: 'constructor', kind: 'x' }];
    expect(
      needsAutoLayout({
        meta: { layout: { positions: 'x' as never } },
        graph: { entry: 'a', nodes },
      }),
    ).toBe(true);
    expect(needsAutoLayout({ meta: {}, graph: { entry: 'a', nodes } })).toBe(true);
    expect(needsAutoLayout({ meta: {}, graph: { entry: 'a', nodes: [null as never] } })).toBe(true);
  });
});

describe('simulate prompts', () => {
  it('reports what the player was shown, starting with an authored banner', () => {
    const doc = structuredClone(goldenFull) as CoreDoc;
    doc.graph.nodes.push({
      id: 'n-hello',
      kind: 'action.banner',
      props: { title: 'Hello from the test' },
      wires: { out: doc.graph.nodes[0].wires!.out },
    });
    doc.graph.nodes[0].wires = { out: ['n-hello'] };
    const r = simulateTool.run({}, doc);
    expect(r.prompts[0]).toMatchObject({
      type: 'ui.prompt',
      kind: 'banner',
      text: 'Hello from the test',
    });
    expect(r.prompts.length).toBeLessThanOrEqual(50);
    expect(r.promptCount).toBeGreaterThanOrEqual(r.prompts.length);
  });
});
