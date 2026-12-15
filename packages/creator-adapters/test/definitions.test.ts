import { describe, it, expect } from 'vitest';
import { goldenFull } from '@udtc/engine';
import { validateTool, simulateTool, listReferenceTool, creatorTools } from '../src/tools';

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
