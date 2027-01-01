// One scenario that uses everything a game can do, played with the same answers every time and compared with the
// saved record of how it went (everything/*.txt). When a change to the record is meant: `npx vitest run test/everything.test.ts -u`, and read the
// diff. Something new the schema allows fails here until the scenario uses it.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { scenarioSchema } from '@udtc/schema';
import { runScenarioValidation, UNSUPPORTED_KINDS } from '../src';
import { l4EngineCheck } from '../src/tools/l4';
import scenario from './everything/scenario.json';
import plays from './everything/plays.json';

// The built engine, so that what really runs can be counted.
const require = createRequire(import.meta.url);
type Fn = (...args: never[]) => unknown;
const engine = require('@udtc/engine') as typeof import('@udtc/engine');
const inside = (file: string) =>
  require(`../../creator-engine/dist/engine/${file}.js`) as Record<string, Fn>;

const ran = {
  kinds: new Set<string>(),
  effects: new Set<string>(),
  tower: new Set<string>(),
  subjects: new Set<string>(),
  comparators: new Set<string>(),
  asked: new Set<string>(),
};
const count = (file: string, name: string, note: (x: never) => void) => {
  const module = inside(file);
  const real = module[name];
  module[name] = (...args) => (note(args[0]), real(...args));
};
count(
  'nodes',
  'interpretNode',
  (n: { kind: string; props?: { towerOp?: { channel: string } } }) => {
    ran.kinds.add(n.kind);
    if (n.props?.towerOp) ran.tower.add(n.props.towerOp.channel);
  },
);
count('effects', 'applyEffect', (e: { op: string }) => void ran.effects.add(e.op));
type Condition = {
  subject?: string;
  comparator?: string;
  allOf?: Condition[];
  anyOf?: Condition[];
  not?: Condition;
};
const noteCondition = (c?: Condition): void => {
  if (c?.subject) ran.subjects.add(c.subject);
  if (c?.comparator) ran.comparators.add(c.comparator);
  [...(c?.allOf ?? []), ...(c?.anyOf ?? []), ...(c?.not ? [c.not] : [])].forEach(noteCondition);
};
count('conditions', 'evalCondition', noteCondition);

/** Plays it, with the listed answers to each kind of question in turn, then the plainest ones. */
function play({ seed, answers }: { seed: string; answers: Record<string, unknown[]> }) {
  const left = structuredClone(answers);
  const record: string[] = [];
  let r = engine.init(scenario, { seed, playerCount: 1 });
  for (let n = 0; ; n++) {
    for (const d of r.directives) {
      const { type, ...rest } = JSON.parse(JSON.stringify(d)) as Record<string, unknown>;
      record.push(`  ${type} ${JSON.stringify(rest)}`);
    }
    const { heroes, clock, foes, adversary, skulls, buildings, flags, counters } = r.state;
    const at = (buildings ?? []).filter((b) => b.skulls || b.destroyed);
    record.push(
      `  = month ${clock.month} turn ${clock.turnInMonth} ${JSON.stringify({ hero: heroes.hero1, foes, adversary, skulls, buildings: at, flags, counters, tower: r.state.tower, brokenSeals: r.state.brokenSeals })}`,
    );
    if (!r.awaiting || n > 300) break;
    const asked = r.awaiting.id;
    ran.asked.add(asked);
    const plain = engine.defaultInputFor(r.awaiting, r.state) as { value: unknown };
    const input = left[asked]?.length ? { ...plain, value: left[asked].shift() } : plain;
    record.push(`> ${asked} ${JSON.stringify(input.value)}`);
    r = engine.step(r.state, input as Parameters<typeof engine.step>[1]);
  }
  return { record: record.join('\n') + '\n', reason: r.state.outcome.reason, left };
}

describe('the everything scenario', () => {
  it('passes every check', () => {
    const { l1, l2, l3, l4 } = runScenarioValidation(scenario, { l4: (d) => l4EngineCheck(d) });
    expect([l1, l2, l3, l4].flatMap((l) => l.errors)).toEqual([]);
  });

  it.each(Object.entries(plays))('plays as it did before: %s', async (name, how) => {
    const { record, reason, left } = play(how);
    expect(reason).toBe(how.ends);
    expect(Object.values(left).flat(), 'answers nobody asked for').toEqual([]);
    expect(record).not.toMatch(/WRONG: |NaN|undefined/);
    await expect(record).toMatchFileSnapshot(`./everything/${name.replace(/ /g, '-')}.txt`);
  });

  // Runs after the plays above.
  it('uses everything a game can do', () => {
    const defs = scenarioSchema.$defs as unknown as Record<
      string,
      {
        properties: Record<string, { enum: string[] }>;
        oneOf: { properties: Record<string, { enum: string[] }> }[];
      }
    >;
    const unused = (all: string[], used: Set<string>, but: string[] = []) =>
      all.filter((x) => !used.has(x) && !but.includes(x));
    // Notes for the author: nothing runs them. Triggers are read, and start the step after them.
    const notes = ['util.comment', 'util.group', 'trigger.schedule', 'trigger.onState'];
    expect(
      unused(defs.node.properties.kind.enum, ran.kinds, [...UNSUPPORTED_KINDS, ...notes]),
    ).toEqual([]);
    expect(unused(defs.effect.properties.op.enum, ran.effects)).toEqual([]);
    // No game runs these yet, and the Creator doesn't offer them.
    const later = [
      'light.custom',
      'light.effect',
      'skull.dropTrigger',
      'wait',
      'rotationBundle',
      'timeline',
    ];
    expect(unused(defs.towerOp.properties.channel.enum, ran.tower, later)).toEqual([]);
    const leaf = defs.condition.oneOf[0].properties;
    expect(unused(leaf.subject.enum, ran.subjects)).toEqual([]);
    expect(unused(leaf.comparator.enum, ran.comparators)).toEqual([]);
    const events = defs.trigger.properties.event.enum;
    expect(events.filter((e) => !JSON.stringify(scenario).includes(`Heard: ${e}.`))).toEqual([]);
    const questions =
      'heroSelect action moveTarget target battleCard trade skullCounter dungeonRoomAdvantage dungeonMove';
    expect(unused(questions.split(' '), ran.asked)).toEqual([]);
  });
});
