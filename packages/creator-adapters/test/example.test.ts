// The example scenario is built by its script (examples/bell-of-hollow-night/build.mjs); this checks the built file.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { autoplay, init, step } from '@udtc/engine';
import { createResolver, runScenarioValidation } from '../src';
import { l4EngineCheck } from '../src/tools/l4';

const file = new URL(
  '../../../examples/bell-of-hollow-night/the-bell-of-hollow-night.json',
  import.meta.url,
);
const doc = JSON.parse(readFileSync(file, 'utf8'));

it('passes every check and plays to an end', () => {
  const r = runScenarioValidation(doc, { l4: (d) => l4EngineCheck(d) });
  expect([r.l1, r.l2, r.l3, r.l4].flatMap((l) => l.errors)).toEqual([]);
  expect(autoplay(doc, { resolver: createResolver() }).fault).toBeUndefined();
});

it('has every picture and sound it names, and credits', () => {
  const { images, sounds } = doc.library.resources;
  const named = (keys: string, from: object) =>
    [...JSON.stringify(from).matchAll(new RegExp(`"(?:${keys})":"([^"]+)"`, 'g'))].map((m) => m[1]);
  const { resources: _, ...library } = doc.library;
  const all = { library, graph: doc.graph };
  expect(named('artRef|imageRef|backRef', all).filter((k) => !(k in images))).toEqual([]);
  expect(named('soundRef', all).filter((k) => !(k in sounds))).toEqual([]);
  // The build refuses a picture that isn't part of a credited painting.
  expect(doc.meta.credits.filter((c: { url?: string }) => c.url).length).toBeGreaterThan(15);
});

it('gives each foe on the board an id of its own, even after one is beaten', () => {
  const spawn = { op: 'foe.spawn', foeId: 'shadow-wolves', location: 'Rimeweald' };
  const remove = { op: 'foe.remove', instanceId: 'foe-1' };
  const d = structuredClone(doc);
  const opening = d.graph.nodes.find((n: { id: string }) => n.id === 'opening-6');
  opening.props.effects = [remove, spawn, spawn];
  let r = init(d, { seed: 'ids', playerCount: 1 });
  r = step(r.state, {
    requestId: 'heroSelect',
    value: { heroId: 'spymaster' },
    kind: 'decision',
  } as never);
  const ids = r.state.foes.map((f) => f.instanceId);
  expect(ids.length).toBe(5);
  expect(new Set(ids).size).toBe(ids.length);
});
