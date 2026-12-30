/**
 * Player-board constants + pure transforms (PRD-03). UTDD is a tracker, not a rules
 * engine: these helpers clamp to the base game's capacities and flag the corruption
 * loss, but never block a move or spend a resource on the player's behalf.
 *
 * Every transform returns a NEW `PlayerBoard` (the store replaces the board by reference),
 * so callers do `update(b => withResource(b, 'warriors', +1))`.
 */
import { COMPANION_CARDS, GAME_RULES, HERO_BY_ID, POTIONS_AND_GEAR } from '@/lib/udtData';
import type { PlayerBoard, VirtueTile } from './types';

/** Carry limits: treasures, and one of each gear type. */
export const TREASURE_CAP = GAME_RULES.treasures;
export const GEAR_CAP = POTIONS_AND_GEAR.filter(
  (p) => p.kind === 'gear' && p.source === 'base',
).length;
/** Alliances' Maxim lets his hero carry 4 more. */
export const treasureCap = (pb: PlayerBoard): number =>
  COMPANION_CARDS.filter((c) => pb.companions.includes(c.name)).reduce<number>(
    (n, c) => n + (c.extraTreasures ?? 0),
    TREASURE_CAP,
  );

/** The corruption that loses the game: the 3rd, or the 4th for the Undaunted Aegis (Iron-Willed). */
export const corruptionLoss = (heroId: string): number =>
  GAME_RULES.corruptionsToLose + (HERO_BY_ID[heroId]?.extraCorruptions ?? 0);

/** Each hero places 3 hero virtue tiles + 1 kingdom virtue tile (rules.md). */
export const HERO_VIRTUE_COUNT = GAME_RULES.heroVirtues;

/** Fungible pools tracked as plain counts. */
export type ResourceKey = 'warriors' | 'spirit' | 'spores' | 'blessings' | 'omarWarriors';

/** Distinct-card collections tracked as labeled lists (some capacity-limited). */
export type ListKey = 'gear' | 'questItems' | 'companions' | 'spells';

/** Item caps; `undefined` = unlimited. */
export const LIST_CAPS: Record<ListKey, number | undefined> = {
  gear: GEAR_CAP,
  questItems: undefined,
  companions: undefined,
  spells: undefined,
};

/** Bump a pool by `delta`, never below 0. */
export function withResource(pb: PlayerBoard, key: ResourceKey, delta: number): PlayerBoard {
  return { ...pb, [key]: Math.max(0, (pb[key] ?? 0) + delta) };
}

/** True once a labeled list is at its capacity (so the UI can hide "add"). */
export function listIsFull(pb: PlayerBoard, key: ListKey): boolean {
  const cap = LIST_CAPS[key];
  return cap !== undefined && (pb[key] ?? []).length >= cap;
}

/** Append a trimmed label to a list, unless blank or the list is full. */
export function withListAdded(pb: PlayerBoard, key: ListKey, label: string): PlayerBoard {
  const value = label.trim();
  if (!value || listIsFull(pb, key)) return pb;
  return { ...pb, [key]: [...(pb[key] ?? []), value] };
}

/** Remove the item at `index` from a list. */
export function withListRemoved(pb: PlayerBoard, key: ListKey, index: number): PlayerBoard {
  return { ...pb, [key]: (pb[key] ?? []).filter((_, i) => i !== index) };
}

function withVirtue(
  pb: PlayerBoard,
  which: 'kingdom' | number,
  change: (tile: VirtueTile) => VirtueTile,
): PlayerBoard {
  const { hero, kingdom } = pb.virtues;
  return {
    ...pb,
    virtues:
      which === 'kingdom'
        ? { hero, kingdom: change(kingdom) }
        : { hero: hero.map((tile, i) => (i === which ? change(tile) : tile)), kingdom },
  };
}

/** Toggle a virtue's active side — a hero tile by index, or the kingdom tile. */
export const withVirtueToggled = (pb: PlayerBoard, which: 'kingdom' | number): PlayerBoard =>
  withVirtue(pb, which, (tile) => ({ ...tile, active: !tile.active }));

/** Take an active virtue out of the game, or bring it back. */
export const withVirtueGone = (pb: PlayerBoard, which: 'kingdom' | number): PlayerBoard =>
  withVirtue(pb, which, ({ gone, ...tile }) =>
    gone ? { ...tile, active: true } : { ...tile, active: false, gone: true },
  );

/** The tile at `index` leaves the game for another hero's, which starts active (Covenant's Cenotaph). */
export function withVirtueSwapped(
  pb: PlayerBoard,
  index: number,
  from: NonNullable<VirtueTile['from']>,
): PlayerBoard {
  const hero = pb.virtues.hero.map((t, i) => (i === index ? { id: t.id, active: true, from } : t));
  return { ...pb, virtues: { ...pb.virtues, hero } };
}

/** Whether a hero's corruption loses the game (display only). */
export function isCorruptionLoss(pb: PlayerBoard): boolean {
  return pb.corruptions.length >= corruptionLoss(pb.heroId);
}

/** How many virtue tiles (hero + kingdom) are on their active side. */
export function activeVirtueCount(pb: PlayerBoard): number {
  return pb.virtues.hero.filter((v) => v.active).length + (pb.virtues.kingdom.active ? 1 : 0);
}
