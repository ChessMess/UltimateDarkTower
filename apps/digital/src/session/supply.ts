/** The supply of skulls: worked out from where the others are, as nothing else records it. */
import type { BoardState } from 'ultimatedarktowerboard';

/** What a game sets aside. The starting skulls come out of it. */
export const SKULL_SUPPLY = 24;
/** A destroyed building takes these out of the game. The 4th skull goes back to the supply. */
const LOST_WITH_BUILDING = 3;

const count = (board: BoardState, key: string) => (board.meta?.[key] as number | undefined) ?? 0;

/** Skulls left to take, given how many were ever dropped in the tower. */
export function skullsLeft(board: BoardState, dropped: number): number {
  let left =
    SKULL_SUPPLY -
    Math.max(0, dropped - count(board, 'skullsCollected')) -
    count(board, 'skullsPending') +
    count(board, 'supplyOffset');
  for (const token of Object.values(board.tokens)) {
    if (token.typeId === 'skull') left -= token.n ?? 0;
    else if (token.typeId === 'building' && token.data?.destroyed) left -= LOST_WITH_BUILDING;
  }
  return Math.max(0, left);
}
