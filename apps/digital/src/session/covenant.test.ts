import { describe, expect, it } from 'vitest';
import { cardText, heroSheet } from '@/features/player-board/cardText';
import { ITEM_OPTIONS } from '@/features/player-board/itemOptions';
import { EXPANSIONS } from '@/lib/udtData';
import { fullDeck, gainCard, withDecks } from './decks';
import { createDefaultConfig, createNewGameSession, heroesIn } from './factory';
import { isCorruptionLoss, withListAdded, withListRemoved } from './playerBoard';
import { deserializeSession, serializeSession } from './serialize';
import type { DeckKey, GameSession } from './types';

const AEGIS = 'undaunted-aegis';
const game = () =>
  createNewGameSession({
    ...createDefaultConfig(),
    expansions: ['covenant'],
    heroes: [
      { heroId: AEGIS, homeKingdom: 'east' },
      { heroId: 'spymaster', homeKingdom: 'west' },
    ],
  });
const all = (s: GameSession, key: DeckKey) =>
  [...s.decks[key].draw, ...s.decks[key].market, ...s.playerBoards.flatMap((pb) => pb[key])].sort();
const inBox = (name: string) =>
  EXPANSIONS['Covenant'].categories.find((c) => c.name === name)!.components.map((c) => c.name!);

describe('a Covenant game', () => {
  it('shuffles its cards into the base decks, each of them with its text', () => {
    for (const [key, name] of [
      ['treasures', 'Treasures'],
      ['corruptions', 'Corruption'],
    ] as const) {
      const cards = fullDeck(key, ['covenant']);
      expect(cards.slice().sort()).toEqual([...fullDeck(key), ...inBox(name)].sort());
      expect(cards.filter((c) => !cardText(key, c))).toEqual([]);
      expect(all(game(), key)).toEqual(cards.sort());
    }
    expect(ITEM_OPTIONS.spells.map((o) => o.value).sort()).toEqual(
      [...inBox('Spell'), ...inBox('Invocation')].sort(),
    );
    expect(ITEM_OPTIONS.spells.filter((o) => !cardText('spells', o.value))).toEqual([]);
  });

  it('adds its four heroes, with their virtues', () => {
    const added = heroesIn(['covenant']).filter((h) => h.source === 'covenant');
    expect(added.map((h) => h.name).sort()).toEqual(inBox('Boards').sort());
    expect(heroesIn([])).toHaveLength(4);
    for (const h of added) {
      const sheet = heroSheet(h.id, 'east');
      expect([sheet.printed.length, sheet.tiles.length, !!sheet.bannerAction]).toEqual([
        2,
        3,
        true,
      ]);
    }
  });

  it('starts the Undaunted Aegis with a corruption, and lets them carry one more', () => {
    let s = game();
    expect(s.playerBoards.map((pb) => pb.corruptions.length)).toEqual([1, 0]);
    const loses = () => s.playerBoards.map(isCorruptionLoss);
    for (const id of [AEGIS, AEGIS, 'spymaster', 'spymaster']) s = gainCard(s, 'corruptions', id);
    expect(loses()).toEqual([false, false]); // 3 and 2
    for (const id of [AEGIS, 'spymaster']) s = gainCard(s, 'corruptions', id);
    expect(loses()).toEqual([true, true]);
  });

  it('comes back from a save, and rebuilds a missing deck with its cards', () => {
    const s = game();
    s.playerBoards[0] = withListAdded(s.playerBoards[0], 'spells', 'Winds of Change');
    const back = deserializeSession(serializeSession(s));
    expect(back).toEqual(s);
    expect(withListRemoved(back.playerBoards[0], 'spells', 0).spells).toEqual([]);
    const { decks: _, ...rest } = back;
    expect(all(withDecks(rest as GameSession), 'corruptions')).toEqual(
      fullDeck('corruptions', ['covenant']).sort(),
    );
  });
});
