import { expect, it } from 'vitest';
import { init, step } from '@udtc/engine';
import scenario from './everything/scenario.json';

it('gives each foe on the board an id of its own, even after one is beaten', () => {
  const spawn = { op: 'foe.spawn', foeId: 'striga', location: 'Rimeweald' };
  const remove = { op: 'foe.remove', instanceId: 'foe-1' };
  const doc = structuredClone(scenario);
  // The banner comes straight after the setup, which puts a foe of each level on the board.
  const banner = doc.graph.nodes.find((n) => n.id === 'n-banner')!;
  Object.assign(banner, { kind: 'effect.apply', props: { effects: [remove, spawn, spawn] } });
  let r = init(doc as never, { seed: 'ids', playerCount: 1 });
  r = step(r.state, {
    requestId: 'heroSelect',
    value: { heroId: 'spymaster' },
    kind: 'decision',
  } as never);
  const ids = r.state.foes.map((f) => f.instanceId);
  expect(ids.length).toBe(4);
  expect(new Set(ids).size).toBe(ids.length);
});
