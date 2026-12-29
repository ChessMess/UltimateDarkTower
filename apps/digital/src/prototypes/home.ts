/** PROTOTYPE. A hero's kingdom, for the colour of the piece. */
import { useEffect } from 'react';
import { useGameStore } from '@/state/gameStore';

export const homeOf = (hero: string): string =>
  useGameStore.getState().session.config.heroes.find((h) => h.heroId === hero)?.homeKingdom ??
  'north';

/** A new game's board is drawn before its heroes' kingdoms are known: draw the pieces again once they are. */
export function useHomeColours() {
  const homes = useGameStore((s) =>
    s.session.config.heroes.map((h) => `${h.heroId} ${h.homeKingdom}`).join(),
  );
  useEffect(() => {
    const { boardSource } = useGameStore.getState();
    if (homes && boardSource) boardSource.load(boardSource.getState());
  }, [homes]);
}
