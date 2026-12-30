/** The supply of skulls: worked out from where the others are, as nothing else records it. */
import {
  doomSkullsAt,
  POWER_SKULLS,
  powerSkullsAt,
  type BoardState,
  type PowerSkull,
} from 'ultimatedarktowerboard';
import { GAME_RULES } from '@/lib/udtData';

/** What a game sets aside. The starting skulls come out of it. */
export const SKULL_SUPPLY = GAME_RULES.skulls;
/** A destroyed building takes all four of its skulls out of the game. */
export const LOST_WITH_BUILDING = GAME_RULES.skullsToDestroyBuilding;

const count = (board: BoardState, key: string) => (board.meta?.[key] as number | undefined) ?? 0;

/** Covenant's doom skulls come from a supply of their own, but fall through the same tower and count on a building. */
export const doomInTower = (board: BoardState): number =>
  Math.max(0, count(board, 'doomDropped') - count(board, 'doomCollected'));
export { doomSkullsAt as doomAt, POWER_SKULLS, powerSkullsAt as powerAt, type PowerSkull };

export type SkullKind = 'plain' | 'doom' | PowerSkull;
export const SKULL_KINDS: SkullKind[] = ['plain', ...POWER_SKULLS, 'doom'];
/** "skull", or "doom skull". */
export const skullName = (kind: SkullKind): string =>
  kind === 'plain' ? 'skull' : `${kind} skull`;
export type SpecialSkull = Exclude<SkullKind, 'plain'>;
export type PowerCount = Partial<Record<PowerSkull, number>>;

/**
 * Alliances' power skulls replace regular ones in the same supply, so every count of skulls includes them. `meta`
 * holds how many of each: in the game (`powerInGame`), ever dropped in the tower and collected from it
 * (`powerDropped`, `powerCollected`), waiting to be placed (`powerPending`), and lost with each building (`powerLost`).
 */
export const powerCount = (
  board: BoardState,
  key: 'powerInGame' | 'powerDropped' | 'powerCollected' | 'powerPending',
): PowerCount => (board.meta?.[key] as PowerCount | undefined) ?? {};
export const plusPower = (a: PowerCount, b: PowerCount, sign: 1 | -1 = 1): PowerCount =>
  Object.fromEntries(
    POWER_SKULLS.flatMap((k) => {
      const n = Math.max(0, (a[k] ?? 0) + sign * (b[k] ?? 0));
      return n ? [[k, n]] : [];
    }),
  );
export const powerLost = (board: BoardState): Record<string, PowerCount> =>
  (board.meta?.powerLost as Record<string, PowerCount> | undefined) ?? {};
export const sumPower = (count: PowerCount): number =>
  POWER_SKULLS.reduce((sum, k) => sum + (count[k] ?? 0), 0);

/** How many skulls of a kind wait to be placed. */
export const pendingOf = (board: BoardState, kind: SkullKind): number => {
  if (kind === 'doom') return count(board, 'doomPending');
  const power = powerCount(board, 'powerPending');
  return kind === 'plain' ? count(board, 'skullsPending') - sumPower(power) : (power[kind] ?? 0);
};

/** The skulls ever dropped in the tower that aren't regular ones, by kind. */
export const specialDropped = (board: BoardState): Partial<Record<SpecialSkull, number>> => ({
  doom: count(board, 'doomDropped'),
  ...powerCount(board, 'powerDropped'),
});
/** The ones still in it. */
export const specialInTower = (board: BoardState): SpecialSkull[] => {
  const power = plusPower(
    powerCount(board, 'powerDropped'),
    powerCount(board, 'powerCollected'),
    -1,
  );
  return [
    ...Array<SpecialSkull>(doomInTower(board)).fill('doom'),
    ...POWER_SKULLS.flatMap((k) => Array<SpecialSkull>(power[k] ?? 0).fill(k)),
  ];
};

/**
 * How `supplyOffset` changes as a building with `skulls` on it, `doom` of them doom skulls, is destroyed: the count
 * below assumes 4 of the supply's are lost with it. A Monument can lose more or fewer.
 */
export const offsetOnLoss = (skulls: number, doom: number, monument: boolean): number =>
  LOST_WITH_BUILDING - (monument ? skulls - doom : Math.min(LOST_WITH_BUILDING, skulls - doom));

/** Skulls left to take, given how many were ever dropped in the tower. */
export function skullsLeft(board: BoardState, dropped: number): number {
  let left =
    SKULL_SUPPLY -
    Math.max(0, dropped - count(board, 'skullsCollected') - doomInTower(board)) -
    count(board, 'skullsPending') +
    count(board, 'supplyOffset');
  for (const token of Object.values(board.tokens)) {
    if (token.typeId === 'skull') left -= (token.n ?? 0) - doomSkullsAt(board, token.location);
    else if (token.typeId === 'building' && token.data?.destroyed) left -= LOST_WITH_BUILDING;
  }
  return Math.max(0, left);
}

/** What's in Alliances' skull bag: the supply, by kind. Without power skulls it's all regular ones. */
export function skullBag(board: BoardState, dropped: number): Record<'plain' | PowerSkull, number> {
  // Added first: `plusPower` stops at 0, and one skull can go through the tower many times.
  let out = plusPower(powerCount(board, 'powerInGame'), powerCount(board, 'powerCollected'));
  out = plusPower(out, powerCount(board, 'powerDropped'), -1);
  out = plusPower(out, powerCount(board, 'powerPending'), -1);
  for (const lost of Object.values(powerLost(board))) out = plusPower(out, lost, -1);
  for (const token of Object.values(board.tokens))
    if (token.typeId === 'skull') out = plusPower(out, powerSkullsAt(board, token.location), -1);
  const plain = Math.max(0, skullsLeft(board, dropped) - sumPower(out));
  return { plain, blight: 0, omen: 0, fire: 0, frost: 0, ...out };
}

/** Which kind comes out of the bag. The players can't see in, so it's by chance. */
export function drawSkull(board: BoardState, dropped: number): 'plain' | PowerSkull {
  const bag = skullBag(board, dropped);
  let at = Math.random() * (bag.plain + sumPower(bag));
  for (const kind of POWER_SKULLS) if ((at -= bag[kind]) < 0) return kind;
  return 'plain';
}
