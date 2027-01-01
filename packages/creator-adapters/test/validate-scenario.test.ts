import { describe, it, expect, vi } from 'vitest';
import { runScenarioValidation } from '../src/validate-scenario';

// Regression guard for the Creator/Player validation de-fork (apps quality plan, item 1).
// Both apps used to carry parallel L1→L2→L3(→L4) pipelines that had drifted; the worst drift
// was Player SHORT-CIRCUITING L3 when L2 failed ("l3: ['L2 must pass']"), so the same malformed
// document produced different problem lists in the two apps. The merged pipeline runs L2 and L3
// independently whenever L1 passes. These tests lock that contract.

// A minimal but fully valid scenario — schema-valid (L1), refs resolve (L2), graph is connected
// and structurally sound (L3). Wires connect the linear spine so no node is orphaned.
function validBase(): Record<string, unknown> {
  return {
    schemaVersion: '0.4.0',
    meta: {
      title: "Recover Azkol's Treasures",
      description: 'Regression fixture.',
      scenarioVersion: '0.1.0',
      designer: { name: 'ChessMess' },
      pins: { udt: '5.0.0' },
      provenance: {
        importedSeed: {
          seed: 'AA9A-AAGS-W634',
          decodedSetup: {
            tier1Foe: 'Brigands',
            tier2Foe: 'Frost Trolls',
            tier3Foe: 'Dragons',
            adversary: 'Ashstrider',
            ally: 'Zaida',
            difficulty: 'Heroic',
            source: 'Core',
            playerCount: 1,
          },
        },
      },
    },
    setup: {
      mode: 'coop',
      difficulty: { profile: 'heroic', skullSupply: 24 },
      playerCountScaling: { turnsPerMonth: { '1': 6, '2': 7, '3': 8, '4': 9 } },
      monthEnd: { resolution: 'randomInRange', default: { minTurn: 3, maxTurn: 6 } },
      selections: {
        adversaryId: 'ashstrider',
        foes: { tier1: 'brigands', tier2: 'frost-trolls', tier3: 'dragons' },
        mainGoalId: 'recover-azkols-treasures',
        allyId: 'zaida',
      },
      board: { boardStateRef: 'board-main' },
    },
    library: {
      buildingTypes: {
        citadel: {
          free: [{ op: 'resource.gain', resource: 'warriors', amount: 1 }],
          enhanced: {
            cost: { resource: 'spirit', amount: 1 },
            effects: [{ op: 'resource.gain', resource: 'warriors', amount: 2 }],
          },
          skullCapacity: 3,
        },
        sanctuary: {
          free: [{ op: 'resource.gain', resource: 'warriors', amount: 1 }],
          enhanced: {
            cost: { resource: 'spirit', amount: 1 },
            effects: [{ op: 'corruption.remove', all: true }],
          },
          skullCapacity: 3,
        },
        village: {
          free: [{ op: 'resource.gain', resource: 'warriors', amount: 1 }],
          enhanced: {
            cost: { resource: 'spirit', amount: 1 },
            effects: [{ op: 'resource.gain', resource: 'spirit', amount: 1 }],
          },
          skullCapacity: 3,
        },
        bazaar: {
          free: [{ op: 'resource.gain', resource: 'warriors', amount: 1 }],
          enhanced: {
            cost: { resource: 'spirit', amount: 1 },
            effects: [{ op: 'market.refresh' }],
          },
          skullCapacity: 3,
        },
      },
    },
    graph: {
      entry: 'n-start',
      nodes: [
        { id: 'n-start', kind: 'lifecycle.gameStart', wires: { out: ['n-month'] } },
        { id: 'n-month', kind: 'lifecycle.startMonth', wires: { out: ['n-eff'] } },
        {
          id: 'n-eff',
          kind: 'effect.apply',
          props: { effects: [{ op: 'resource.gain', resource: 'warriors', amount: 2 }] },
          wires: { out: ['n-tower'] },
        },
        { id: 'n-tower', kind: 'tower.op', props: { towerOp: { channel: 'skull.dropTrigger' } } },
      ],
    },
  };
}

describe('runScenarioValidation — merged pipeline (item 1 de-fork)', () => {
  it('accepts a fully valid scenario at L1–L3', () => {
    const r = runScenarioValidation(validBase());
    expect(r.l1.ok).toBe(true);
    expect(r.l2.ok).toBe(true);
    expect(r.l3.ok).toBe(true);
    expect(r.allOk).toBe(true);
  });

  it('runs L2 AND L3 independently when L1 passes — a doc that breaks both reports both', () => {
    const bad = validBase();
    // L2 break: an adversary that is not in the UDT roster (still a schema-valid string).
    (
      (bad.setup as Record<string, unknown>).selections as Record<string, unknown> as {
        adversaryId: string;
      }
    ).adversaryId = 'giant-spider';
    // L3 break: point entry at a node id that does not exist (schema-valid string).
    (bad.graph as Record<string, unknown>).entry = 'n-nonexistent';

    const r = runScenarioValidation(bad);
    expect(r.l1.ok).toBe(true);
    expect(r.l2.ok).toBe(false);
    expect(r.l3.ok).toBe(false);
    // The regression: L3 must carry the REAL graph error, not the old "L2 must pass" placeholder.
    expect(r.l2.errors.some((e) => e.includes('giant-spider'))).toBe(true);
    expect(r.l3.errors.some((e) => e.includes('n-nonexistent'))).toBe(true);
    expect(r.l3.errors).not.toContain('L2 must pass');
    expect(r.allOk).toBe(false);
  });

  it('gates L2/L3 with a placeholder and never runs L4 when L1 fails', () => {
    const l4 = vi.fn(() => ({ ok: true, errors: [] }));
    const r = runScenarioValidation({ not: 'a scenario' }, { l4 });
    expect(r.l1.ok).toBe(false);
    expect(r.l2.errors).toEqual(['L1 must pass first']);
    expect(r.l3.errors).toEqual(['L1 must pass first']);
    expect(r.l4).toEqual({ ok: false, errors: [] });
    expect(l4).not.toHaveBeenCalled();
    expect(r.allOk).toBe(false);
  });

  it('omits l4 entirely when no L4 runner is supplied (Creator shape)', () => {
    const r = runScenarioValidation(validBase());
    expect('l4' in r).toBe(false);
  });

  it('runs the opt-in L4 runner only after L1–L3 pass, and folds it into allOk (Player shape)', () => {
    const passing = vi.fn(() => ({ ok: true, errors: [] }));
    const rOk = runScenarioValidation(validBase(), { l4: passing });
    expect(passing).toHaveBeenCalledTimes(1);
    expect(rOk.l4).toEqual({ ok: true, errors: [] });
    expect(rOk.allOk).toBe(true);

    const failing = vi.fn(() => ({ ok: false, errors: ['engine.init blew up'] }));
    const rBad = runScenarioValidation(validBase(), { l4: failing });
    expect(failing).toHaveBeenCalledTimes(1);
    expect(rBad.l4.ok).toBe(false);
    expect(rBad.allOk).toBe(false);
  });

  it('says which steps have nothing set', () => {
    const doc = validBase();
    (doc.graph as { nodes: object[] }).nodes.push({ id: 'n-pic', kind: 'media.showImage' });
    const r = runScenarioValidation(doc);
    expect(r.l1.ok).toBe(true);
    expect(r.l3.errors.some((e) => e.startsWith('node "n-pic" has nothing set yet'))).toBe(true);
  });

  it('takes a large video held in the scenario, and still no nonsense address', () => {
    const at = (uri: string) => {
      const doc = validBase();
      doc.library = { ...(doc.library as object), resources: { videos: { v: uri } } };
      return runScenarioValidation(doc).l1.ok;
    };
    expect(at('data:video/mp4;base64,' + 'A'.repeat(33_000_000))).toBe(true);
    expect(at('https://example.com/v.mp4')).toBe(true);
    expect(at('not an address')).toBe(false);
  });

  it('says which steps have an exit that leads nowhere, and which name no real seal', () => {
    const errors = (node: object) => {
      const doc = validBase();
      (doc.graph as { nodes: object[] }).nodes.push({ id: 'n-x', ...node });
      return runScenarioValidation(doc).l3.errors.filter((e) => !e.includes('unreachable'));
    };
    const props = { condition: { subject: 'flag', comparator: 'eq', value: true, key: 'f' } };
    const entry = [String((validBase().graph as { entry: string }).entry)];
    expect(errors({ kind: 'cond.branch', props, wires: { true: entry } })).toEqual([
      'node "n-x" has nothing connected to its "false" exit',
    ]);
    expect(errors({ kind: 'cond.check', props, wires: { pass: entry } })).toEqual([
      'node "n-x" has nothing connected to its "fail" exit',
    ]);
    expect(errors({ kind: 'cond.check', props, wires: { out: entry } })).toEqual([]);
    const seal = (id: string) => ({
      kind: 'tower.op',
      props: { towerOp: { channel: 'seal.break', seal: id } },
    });
    expect(errors(seal('north:top'))).toEqual([]);
    expect(errors(seal('nonsense'))[0]).toContain("a seal the tower doesn't have");
  });

  it('says which effects name something the game or the scenario has not got', () => {
    const errors = (effect: object) => {
      const doc = validBase() as unknown as { graph: { nodes: object[] } };
      doc.graph.nodes.push({ id: 'n-x', kind: 'effect.apply', props: { effects: [effect] } });
      return runScenarioValidation(doc).l2.errors;
    };
    for (const [effect, what] of [
      [{ op: 'foe.move', foeId: 'brigands', to: 'Nowhere' }, 'Nowhere'],
      [{ op: 'foe.remove', foeId: 'zzz' }, 'zzz'],
      [{ op: 'hero.placeOrMove', to: 'Nowhere' }, 'Nowhere'],
      [{ op: 'building.destroy', location: 'Nowhere' }, 'Nowhere'],
      [{ op: 'board.placeMarker', location: 'Nowhere', markerType: 'x' }, 'Nowhere'],
      [{ op: 'token.place', tokenTypeId: 'nope', target: 'Dayside' }, 'library.tokenTypes'],
      [{ op: 'quest.spawnDungeon', dungeon: 'nope' }, 'library.dungeons'],
      [
        {
          op: 'hero.scope',
          scope: 'self',
          effects: [{ op: 'foe.spawn', foeId: 'brigands', location: 'Nowhere' }],
        },
        'Nowhere',
      ],
    ] as const)
      expect(errors(effect), JSON.stringify(effect)).toEqual([expect.stringContaining(what)]);
    expect(errors({ op: 'hero.placeOrMove', to: 'the-tower' })).toEqual([]);
    expect(errors({ op: 'foe.move', foeId: 'brigands', to: 'Dayside' })).toEqual([]);
  });

  it('says which effects are unfinished, wherever they are', () => {
    const errors = (effect: object) => {
      const doc = validBase() as unknown as { graph: { nodes: object[] } };
      doc.graph.nodes.push({ id: 'n-x', kind: 'effect.apply', props: { effects: [effect] } });
      return runScenarioValidation(doc).l2.errors;
    };
    // as the Creator starts them
    const move = errors({ op: 'foe.move', foeId: '', to: '' });
    expect(move).toContain('node "n-x" foe.move has no foeId yet');
    expect(move).toContain('node "n-x" foe.move has no to yet');
    expect(errors({ op: 'deck.draw', deck: '' })[0]).toContain('has no deck yet');
    expect(errors({ op: 'deck.draw', deck: 'nope' })[0]).toContain('library.decks');
    expect(errors({ op: 'hero.scope', scope: 'self', effects: [{ op: 'skull.remove' }] })).toEqual([
      'node "n-x" skull.remove has no count yet',
    ]);
    expect(errors({ op: 'counter.set', name: 'c', value: 0 })).toEqual([]);
  });
});
