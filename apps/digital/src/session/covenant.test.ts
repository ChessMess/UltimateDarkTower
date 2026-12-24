import { describe, expect, it } from 'vitest';
import { BoardStateController, buildingAt, monumentAt, skullsAt } from 'ultimatedarktowerboard';
import {
  cardText,
  heroSheet,
  monumentText,
  swappedVirtue,
  virtuesOutside,
} from '@/features/player-board/cardText';
import { ITEM_OPTIONS } from '@/features/player-board/itemOptions';
import { MARKER_GROUPS } from '@/features/board/markers';
import { foundationOf } from '@/lib/monuments';
import { EXPANSIONS } from '@/lib/udtData';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import { chargesOn, fullDeck, gainCard, loseCard, withCharges, withDecks } from './decks';
import { createDefaultConfig, createNewGameSession, heroesIn } from './factory';
import { isCorruptionLoss, withListAdded, withListRemoved, withVirtueSwapped } from './playerBoard';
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

  it('opens a save from before expansions as a base game', () => {
    const old = JSON.parse(serializeSession(createNewGameSession(createDefaultConfig())));
    delete old.config.expansions;
    expect(deserializeSession(JSON.stringify(old)).config.expansions).toEqual([]);
  });

  it('keeps the charges on a wand until it is lost', () => {
    const wand = 'Wand of Celerity';
    let s = gainCard(game(), 'treasures', AEGIS, wand);
    const pb = () => s.playerBoards.find((b) => b.heroId === AEGIS)!;
    expect(chargesOn(pb(), wand)).toBe(4);
    expect(chargesOn(pb(), "Azkol's Chakram")).toBeUndefined();
    s = { ...s, playerBoards: s.playerBoards.map((b) => withCharges(b, wand, -3)) };
    s = deserializeSession(serializeSession(s));
    expect(chargesOn(pb(), wand)).toBe(1);
    s = gainCard(loseCard(s, 'treasures', AEGIS, 0), 'treasures', AEGIS, wand);
    expect(chargesOn(pb(), wand)).toBe(4);
  });

  it('swaps a virtue for one of a hero who is not in the game', () => {
    let s = game();
    const all = virtuesOutside(s.playerBoards);
    const heroes = s.playerBoards.map((b) => b.heroId);
    expect(all.some((v) => heroes.includes(v.from.heroId))).toBe(false);
    // Another hero has an Inspiring too, which does something else.
    const gained = all.find((v) => v.virtue.name === 'Inspiring')!;
    s = {
      ...s,
      playerBoards: s.playerBoards.map((b) =>
        b.heroId === AEGIS ? withVirtueSwapped(b, 1, gained.from) : b,
      ),
    };
    s = deserializeSession(serializeSession(s));
    const tiles = s.playerBoards.find((b) => b.heroId === AEGIS)!.virtues.hero;
    expect(tiles.map((t) => t.active)).toEqual([false, true, false]);
    expect(tiles.map(swappedVirtue)).toEqual([undefined, gained.virtue, undefined]);
    expect(virtuesOutside(s.playerBoards)).toHaveLength(all.length - 1);
  });

  it('has a foundation and a card for every Monument', () => {
    const cards = MARKER_GROUPS.flatMap((g) => g.markers)
      .flatMap((m) => foundationOf(m.id) ?? [])
      .map((id) => monumentText(id)!);
    expect(cards.map((c) => c.name).sort()).toEqual(
      EXPANSIONS['Covenant'].categories
        .find((c) => c.name === 'Monuments')!
        .components.map((c) => c.type)
        .sort(),
    );
    for (const { lines } of cards) {
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(lines.join()).not.toMatch(/\[[SWIC]\]/);
    }
  });

  it('loses a Monument with its building, but not the Necropolis to skulls', () => {
    const board = new ManualBoardSource(new BoardStateController());
    const at = (l: string) => {
      const s = board.getState();
      return [monumentAt(s, l), skullsAt(s, l), buildingAt(s, l).destroyed];
    };
    board.setMonument('Upper Ice Fangs', 'argent-oak');
    board.addSkull('Upper Ice Fangs', 4);
    expect(at('Upper Ice Fangs')).toEqual([undefined, 0, true]);

    board.setMonument("Egan's End", 'endless-necropolis');
    board.addSkull("Egan's End", 6);
    expect(at("Egan's End")).toEqual(['endless-necropolis', 6, false]);
  });
});
