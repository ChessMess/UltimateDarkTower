/** What each of Alliances' power skulls takes from a hero who enters its space. */
import { spellOut } from '@/features/player-board/cardText';
import type { PowerSkull } from '@/session';
import { EXPANSION_PIECE_BY_ID } from './udtData';

export const powerLoss = (kind: PowerSkull): string =>
  spellOut(EXPANSION_PIECE_BY_ID[`${kind}-skull`].lose!);
