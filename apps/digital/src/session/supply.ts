/** The supply of skulls: worked out from where the others are, as nothing else records it. */
import { skullTokenId, type BoardState, type PlacedToken } from 'ultimatedarktowerboard';

/** What a game sets aside. The starting skulls come out of it. */
export const SKULL_SUPPLY = 24;
/** A destroyed building takes these out of the game. The 4th skull goes back to the supply. */
const LOST_WITH_BUILDING = 3;

const count = (board: BoardState, key: string) => (board.meta?.[key] as number | undefined) ?? 0;

/** Covenant's doom skulls come from a supply of their own, but fall through the same tower and count on a building. */
export const doomInTower = (board: BoardState): number =>
  Math.max(0, count(board, 'doomDropped') - count(board, 'doomCollected'));
/** How many of a skull token's are doom skulls. */
const doomOn = (skulls?: PlacedToken): number => (skulls?.data?.doom as number | undefined) ?? 0;
export const doomAt = (board: BoardState, location: string): number =>
  doomOn(board.tokens[skullTokenId(location)]);

/**
 * How `supplyOffset` changes as a building with `skulls` on it, `doom` of them doom skulls, is destroyed: the count
 * above assumes 3 of the supply's are lost with it. All of a Monument's are.
 */
export function offsetOnLoss(skulls: number, doom: number, monument: boolean): number {
  const usual = skulls - doom;
  if (monument) return LOST_WITH_BUILDING - usual;
  return doom > 0 ? LOST_WITH_BUILDING - Math.min(LOST_WITH_BUILDING, usual) : 0;
}

/** Skulls left to take, given how many were ever dropped in the tower. */
export function skullsLeft(board: BoardState, dropped: number): number {
  let left =
    SKULL_SUPPLY -
    Math.max(0, dropped - count(board, 'skullsCollected') - doomInTower(board)) -
    count(board, 'skullsPending') +
    count(board, 'supplyOffset');
  for (const token of Object.values(board.tokens)) {
    if (token.typeId === 'skull') left -= (token.n ?? 0) - doomOn(token);
    else if (token.typeId === 'building' && token.data?.destroyed) left -= LOST_WITH_BUILDING;
  }
  return Math.max(0, left);
}
