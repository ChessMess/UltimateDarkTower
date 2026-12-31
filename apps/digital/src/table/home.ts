/** How a hero's piece looks: a shield in their kingdom's colour, or their picture. */
import { useEffect } from 'react';
import { useGameStore } from '@/state/gameStore';
import { heroArt } from './bits';
import { sigilToken } from './sigils';

export const homeOf = (hero: string): string =>
  useGameStore.getState().session.config.heroes.find((h) => h.heroId === hero)?.homeKingdom ??
  'north';

/** Read each time a piece is drawn: the board takes its picture function only once. */
export const pieces = { pictures: localStorage.getItem('table-heroes') === 'pictures' };

/** A hero without a picture keeps the shield. */
export const heroPiece = (hero: string): string =>
  (pieces.pictures && heroArt(hero)) || sigilToken(hero, homeOf(hero));

/**
 * A new game's board is drawn before its heroes' kingdoms are known: draw the pieces again once they are, and when
 * the player changes how they look.
 */
export function useHeroPieces(pictures: boolean) {
  const homes = useGameStore((s) =>
    s.session.config.heroes.map((h) => `${h.heroId} ${h.homeKingdom}`).join(),
  );
  useEffect(() => {
    const { boardSource } = useGameStore.getState();
    if (homes && boardSource) boardSource.load(boardSource.getState());
  }, [homes, pictures]);
}
