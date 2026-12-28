/** The supply of skulls: worked out from where the others are, as nothing else records it. */
import { doomSkullsAt, type BoardState } from 'ultimatedarktowerboard';

/** What a game sets aside. The starting skulls come out of it. */
export const SKULL_SUPPLY = 24;
/** A destroyed building takes all four of its skulls out of the game. */
export const LOST_WITH_BUILDING = 4;

const count = (board: BoardState, key: string) => (board.meta?.[key] as number | undefined) ?? 0;

/** Covenant's doom skulls come from a supply of their own, but fall through the same tower and count on a building. */
export const doomInTower = (board: BoardState): number =>
  Math.max(0, count(board, 'doomDropped') - count(board, 'doomCollected'));
export { doomSkullsAt as doomAt };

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
