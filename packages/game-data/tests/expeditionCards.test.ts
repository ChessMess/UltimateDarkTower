import { expansions } from '../src/boxInventory';
import {
  EXPEDITION_REWARD_BY_ID,
  EXPEDITION_REWARDS,
  GEAR_UPGRADES,
  TORMENTS,
} from '../src/expeditionCards';
import { EXPEDITIONS, PATH_TOKENS } from '../src/expeditions';

test('torment and gear upgrade counts match the box', () => {
  const inBox = (type: string): number | undefined =>
    expansions
      .find((b) => b.name === 'Expeditions')
      ?.categories.flatMap((c) => c.components)
      .find((c) => c.type === type)?.count;
  expect(TORMENTS.filter((t) => t.tier === 'Global')).toHaveLength(inBox('Global Torment')!);
  expect(TORMENTS.filter((t) => t.tier !== 'Global')).toHaveLength(inBox('Foe Torment')!);
  expect(GEAR_UPGRADES).toHaveLength(inBox('Gear Upgrade')!);
  expect(new Set(TORMENTS.map((t) => t.text)).size).toBe(TORMENTS.length);
});

test('each expedition has one event and six items about its own site token', () => {
  for (const e of EXPEDITIONS) {
    const own = EXPEDITION_REWARDS.filter((r) => r.expedition === e.id);
    expect(own.filter((r) => r.kind === 'event')).toHaveLength(1);
    const items = own.filter((r) => r.kind === 'item');
    expect(items).toHaveLength(6);
    for (const i of items) expect(i.advantage).toMatch(/^\+\d/);
  }
  expect(Object.keys(EXPEDITION_REWARD_BY_ID)).toHaveLength(EXPEDITION_REWARDS.length);
});

test('each expedition has 12 major and 12 minor reward cards, and 15 path tokens', () => {
  const total = (ns: number[]): number => ns.reduce((a, b) => a + b, 0);
  for (const { id } of EXPEDITIONS) {
    const cards = (minor: boolean): number =>
      total(
        EXPEDITION_REWARDS.filter((r) => (r.kind === 'minor') === minor).map(
          (r) => r.copies[id] ?? 0,
        ),
      );
    expect(cards(false)).toBe(12);
    expect(cards(true)).toBe(12);
    expect(total(PATH_TOKENS.filter((t) => t.expedition === id).map((t) => t.count))).toBe(15);
  }
});
