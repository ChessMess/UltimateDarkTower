/** What each of Alliances' power skulls takes from a hero who enters its space. */
import { spellOut } from '@/features/player-board/cardText';
import { POWER_SKULLS, powerAt, type PowerSkull } from '@/session';
import type { BoardState } from 'ultimatedarktowerboard';
import { EXPANSION_PIECE_BY_ID } from './udtData';

export const powerLoss = (kind: PowerSkull): string =>
  spellOut(EXPANSION_PIECE_BY_ID[`${kind}-skull`].lose!);

/** What entering a space costs a hero, or '' if nothing there does. */
export const tollAt = (board: BoardState, location: string): string => {
  const here = powerAt(board, location);
  return POWER_SKULLS.filter((k) => here[k])
    .map((k) => `lose ${powerLoss(k)}${here[k]! > 1 ? ` ×${here[k]}` : ''}`)
    .join(', ');
};
