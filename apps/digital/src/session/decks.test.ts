import { describe, expect, it } from 'vitest';
import { EXPANSIONS } from '@/lib/udtData';
import {
  gainCard,
  fullDeck,
  loseCard,
  removeCard,
  clearMarket,
  resizeMarket,
  returnCard,
  withDecks,
} from './decks';
import { createDefaultConfig, createNewGameSession } from './factory';
import { deserializeSession, serializeSession } from './serialize';
import type { DeckKey, GameSession } from './types';

const [A, B] = ['relic-hunter', 'spymaster'];
const game = () =>
  createNewGameSession({
    ...createDefaultConfig(),
    heroes: [
      { heroId: A, homeKingdom: 'east' },
      { heroId: B, homeKingdom: 'west' },
    ],
  });
const all = (s: GameSession, key: DeckKey) =>
  [...s.decks[key].draw, ...s.decks[key].market, ...s.playerBoards.flatMap((pb) => pb[key])].sort();
const whole = (key: DeckKey) => fullDeck(key).sort();

describe('decks', () => {
  it('are the cards in the box', () => {
    const box = (name: string) =>
      EXPANSIONS['Base Game'].categories
        .find((c) => c.name === name)!
        .components.flatMap((c) => Array<string>(c.count!).fill(c.name!))
        .sort();
    expect(whole('treasures')).toEqual(box('Treasures'));
    expect(whole('potions')).toEqual(box('Potions'));
    expect(whole('corruptions')).toEqual(box('Corruption'));
  });

  it('keep every card exactly once, whatever is done with them', () => {
    let s = game();
    expect(s.decks.treasures.market).toHaveLength(3);
    const [first, second] = s.decks.treasures.market;
    const next = s.decks.treasures.draw[0];

    s = gainCard(s, 'treasures', A, first);
    expect(s.playerBoards[0].treasures).toEqual([first]);
    expect(s.decks.treasures.market).toEqual(expect.arrayContaining([second, next]));
    expect(gainCard(s, 'treasures', B, first)).toBe(s); // someone has it

    s = returnCard(s, 'treasures', second);
    expect(s.decks.treasures.draw.at(-1)).toBe(second);
    s = gainCard(s, 'treasures', B, second); // searched for in the deck
    expect(s.playerBoards[1].treasures).toEqual([second]);

    for (let i = 0; i < 6; i++) s = gainCard(s, 'treasures', A);
    expect(s.playerBoards[0].treasures).toHaveLength(7); // over 4: the players choose which to lose
    s = loseCard(s, 'treasures', A, 0);
    expect(s.decks.treasures.draw.at(-1)).toBe(first);

    for (let i = 0; i < 5; i++) s = gainCard(s, 'potions', A);
    s = loseCard(s, 'potions', A, 2);
    expect(s.playerBoards[0].potions).toHaveLength(4);
    for (let i = 0; i < 5; i++) s = gainCard(s, 'corruptions', B);
    expect(s.playerBoards[1].corruptions).toHaveLength(3);

    for (const key of ['treasures', 'potions', 'corruptions'] as const)
      expect(all(s, key)).toEqual(whole(key));
    expect(deserializeSession(serializeSession(s))).toEqual(s);
  });

  it('shrink the market by a card the players choose, and take cards out of the game', () => {
    const { draw, market } = game().decks.treasures;
    const none = clearMarket({
      ...game(),
      decks: { ...game().decks, treasures: { draw, market, size: 3 } },
    });
    expect(none.decks.treasures).toEqual({ draw: [...draw, ...market], market: [], size: 0 });
    let s = resizeMarket(game(), -1);
    const [gone, kept, also] = s.decks.treasures.market;
    expect(s.decks.treasures.market).toHaveLength(3);
    const under = s.decks.potions.draw[1];
    s = removeCard(s, 'potions');
    expect(s.decks.potions.draw[0]).toBe(under);
    expect(s.decks.potions.draw).toHaveLength(17);
    s = removeCard(s, 'treasures', gone);
    expect(s.decks.treasures.market).toEqual([kept, also]);
    expect(all(s, 'treasures')).not.toContain(gone);
    expect(resizeMarket(s, 1).decks.treasures.market).toHaveLength(3);
  });

  it('run out quietly', () => {
    let s = game();
    for (const card of fullDeck('treasures')) s = removeCard(s, 'treasures', card);
    expect(s.decks.treasures).toEqual({ draw: [], market: [], size: 3 });
    expect(gainCard(s, 'treasures', A)).toBe(s);
  });

  it('come to a save from before them, which only counted potions and corruptions', () => {
    const { decks: _, ...old } = game();
    const [pb, other] = old.playerBoards;
    const { corruptions: __, ...rest } = pb;
    const s = withDecks({
      ...old,
      playerBoards: [{ ...rest, treasures: ['Lamp of Hope'], potions: 2, corruption: 1 }, other],
    } as unknown as GameSession);
    expect(s.playerBoards[0]).toMatchObject({ treasures: ['Lamp of Hope'] });
    expect(s.playerBoards[0].potions).toHaveLength(2);
    expect(s.playerBoards[0].corruptions).toHaveLength(1);
    expect(s.playerBoards[0]).not.toHaveProperty('corruption');
    for (const key of ['treasures', 'potions', 'corruptions'] as const)
      expect(all(s, key)).toEqual(whole(key));
    const bad = withDecks({ ...s, decks: { treasures: { draw: 7 } } } as unknown as GameSession);
    expect(all(bad, 'treasures')).toEqual(whole('treasures'));
  });
});
