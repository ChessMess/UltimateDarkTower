import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { goldenFull } from '@udtc/engine';
import {
  applyPatch,
  getPointer,
  PatchError,
  scaffoldScenario,
  syncDungeonNodes,
  dungeonsOf,
  l4EngineCheck,
  runScenarioValidation,
  UDT_PIN,
  GAME_DATA_PIN,
  type CoreDoc,
} from '../src/tools';

const golden = () => structuredClone(goldenFull) as CoreDoc;
const errorsOf = (r: ReturnType<typeof runScenarioValidation>) => ({
  l1: r.l1.errors,
  l2: r.l2.errors,
  l3: r.l3.errors,
});

describe('scaffoldScenario', () => {
  const doc = scaffoldScenario({
    title: 'Tiny',
    designer: '',
    mode: 'coop',
    difficultyProfile: 'heroic',
    skullSupply: 20,
    monthEndMin: 3,
    monthEndMax: 5,
  });

  it('passes L1–L3 (guards the move out of the Creator)', () => {
    const r = runScenarioValidation(doc);
    expect(r.allOk, JSON.stringify(errorsOf(r))).toBe(true);
  });

  it('pins match the workspace packages', () => {
    const version = (p: string) =>
      JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')).version;
    expect(UDT_PIN).toBe(version('../../core/package.json'));
    expect(GAME_DATA_PIN).toBe(version('../../game-data/package.json'));
    expect(doc.meta.pins).toEqual({ udt: UDT_PIN, gameData: GAME_DATA_PIN });
  });
});

describe('applyPatch', () => {
  it('applies add/replace/remove/move/copy/test', () => {
    const doc = { a: { b: 1 }, list: [1, 2], 'x/y': 'slash' };
    const out = applyPatch(doc, [
      { op: 'test', path: '/a/b', value: 1 },
      { op: 'add', path: '/list/-', value: 3 },
      { op: 'add', path: '/list/0', value: 0 },
      { op: 'replace', path: '/a/b', value: 2 },
      { op: 'copy', from: '/a', path: '/c' },
      { op: 'move', from: '/x~1y', path: '/z' },
      { op: 'remove', path: '/list/1' },
    ]);
    expect(out).toEqual({ a: { b: 2 }, c: { b: 2 }, list: [0, 2, 3], z: 'slash' });
  });

  it('is atomic: a failing op leaves the input byte-identical', () => {
    const doc = golden();
    const before = JSON.stringify(doc);
    expect(() =>
      applyPatch(doc, [
        { op: 'replace', path: '/meta/title', value: 'changed' },
        { op: 'remove', path: '/graph/nodes/9999' },
      ]),
    ).toThrow(PatchError);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it('names the failing op', () => {
    try {
      applyPatch({}, [{ op: 'test', path: '/missing', value: 1 }]);
      expect.unreachable();
    } catch (e) {
      expect((e as PatchError).opIndex).toBe(0);
      expect((e as Error).message).toMatch(/op 0 \(test \/missing\)/);
    }
  });

  it('refuses __proto__/constructor/prototype segments', () => {
    const doc = { meta: { title: 't' } };
    for (const seg of ['__proto__', 'constructor', 'prototype']) {
      expect(() =>
        applyPatch(doc, [{ op: 'add', path: `/meta/${seg}`, value: { polluted: true } }]),
      ).toThrow(/not allowed/);
    }
    expect(Object.getPrototypeOf(doc.meta)).toBe(Object.prototype);
  });

  it('rejects malformed pointers and indexes', () => {
    expect(() => applyPatch({ l: [] }, [{ op: 'add', path: 'l/0', value: 1 }])).toThrow();
    expect(() => applyPatch({ l: [] }, [{ op: 'add', path: '/l/01', value: 1 }])).toThrow();
    expect(() => applyPatch({ l: [] }, [{ op: 'add', path: '/l/2', value: 1 }])).toThrow();
  });
});

describe('getPointer', () => {
  it('reads sub-paths and throws on a miss', () => {
    expect(getPointer(goldenFull, '/graph/entry')).toBe((goldenFull as CoreDoc).graph.entry);
    expect(() => getPointer(goldenFull, '/nope')).toThrow(/path not found/);
  });
});

describe('syncDungeonNodes after a patch', () => {
  it('adding a room to a subflow-referenced dungeon yields its room node, and L3 stays clean', () => {
    const base = '/library/dungeons/azkol-vault-dungeon/rooms';
    const patched = applyPatch(golden(), [
      { op: 'replace', path: `${base}/0/exits/S`, value: 'door' },
      {
        op: 'add',
        path: `${base}/-`,
        value: {
          id: 'vault-annex',
          cell: { col: 0, row: 1 },
          exits: { N: 'door', E: 'wall', S: 'wall', W: 'wall' },
        },
      },
    ]);
    const { nodes } = syncDungeonNodes(patched, dungeonsOf(patched));
    const doc = { ...patched, graph: { ...patched.graph, nodes } };

    const annex = nodes.find((n) => n.id === 'n-droom-azkol-vault-dungeon-vault-annex');
    expect(annex?.props).toEqual({ roomId: 'vault-annex' });
    expect(annex?.wires?.N).toEqual(['n-room-a']); // existing room node reused, not duplicated
    expect(nodes.find((n) => n.id === 'n-room-a')?.wires?.S).toEqual([annex!.id]);

    const r = runScenarioValidation(doc);
    expect(r.allOk, JSON.stringify(errorsOf(r))).toBe(true);
  });
});

describe('l4EngineCheck', () => {
  it('accepts goldenFull and rejects a doc the engine cannot load', () => {
    expect(l4EngineCheck(goldenFull).ok).toBe(true);
    const bad = l4EngineCheck({ not: 'a scenario' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});
