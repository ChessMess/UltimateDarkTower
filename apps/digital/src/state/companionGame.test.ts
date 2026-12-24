/** A game that a companion app sets up here, on a real board. */
import {
  BoardStateController,
  adversaryOf,
  foesOf,
  heroesOf,
  skullTokenId,
} from 'ultimatedarktowerboard';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD_LOCATIONS } from '@/lib/udtData';
import { deserializeSession, skullsLeft } from '@/session';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import { useGameStore } from './gameStore';

const store = () => useGameStore.getState();
const board = () => store().boardState!;
const SETUP = {
  seed: 'ABCD',
  difficulty: 'Heroic',
  players: 2,
  adversary: 'ashstrider',
  foes: ['oreks', 'frost-trolls', 'dragons'],
  skulls: { on: ['Bazaar', 'Village'], each: 2 },
};
const skullsOn = (kind: string) =>
  BOARD_LOCATIONS.filter((l) => l.building === kind).map(
    (l) => board().tokens[skullTokenId(l.name)]?.n ?? 0,
  );

describe('a companion’s game', () => {
  beforeEach(() => {
    store().unregisterBoard();
    store().registerBoard(
      new ManualBoardSource(new BoardStateController()),
      { set: vi.fn(), get: () => null, subscribe: () => () => {} } as never,
      {} as never,
    );
    store().openFromCompanion(null);
  });

  it('starts bare, then has the setup’s skulls and foes, once', () => {
    expect(skullsOn('Village')).toEqual([0, 0, 0, 0]);
    store().setupFromCompanion(SETUP);
    expect(skullsOn('Village')).toEqual([2, 2, 2, 2]);
    expect(skullsOn('Bazaar')).toEqual([2, 2, 2, 2]);
    expect(skullsOn('Sanctuary')).toEqual([0, 0, 0, 0]);
    expect(store().session.config).toMatchObject({
      playerCount: 2,
      adversary: 'ashstrider',
      foes: { level2: 'oreks', level3: 'frost-trolls', level4: 'dragons' },
    });
    store().addSkull('Bone Hills');
    const before = board();
    store().setupFromCompanion({ ...SETUP, seed: 'OTHER' });
    expect(board()).toEqual(before);
  });

  it('takes the starting skulls from the supply, and the month and turn from the companion', () => {
    store().setupFromCompanion(SETUP);
    expect(skullsLeft(board(), 0)).toBe(8);
    store().dismissReminder('final-month');
    store().turnFromCompanion(2, 3);
    store().turnFromCompanion(7, 1);
    expect(store().session.progress).toMatchObject({
      month: 2,
      turn: 3,
      dismissedReminders: ['final-month'],
    });
  });

  it('refuses what it doesn’t know', () => {
    store().setupFromCompanion({ seed: 'X', players: 99, adversary: 'nobody', foes: ['?'] });
    expect(store().session.config).toMatchObject({ playerCount: 4, adversary: null });
    store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Nowhere' });
    store().foeFromCompanion({ id: '1', foe: 'nobody', location: 'Bone Hills' });
    expect(foesOf(board())).toHaveLength(0);
  });

  it('keeps the foes already there when the heroes are chosen, and across a save', () => {
    store().setupFromCompanion(SETUP);
    store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Bone Hills' });
    store().chooseHeroes([
      { heroId: 'spymaster', homeKingdom: 'north' },
      { heroId: 'relic-hunter', homeKingdom: 'south' },
    ]);
    expect(foesOf(board()).map((f) => f.location)).toEqual(['Bone Hills']);
    expect(heroesOf(board())).toHaveLength(2);
    expect(store().session.playerBoards.map((b) => b.homeKingdom)).toEqual(['north', 'south']);
    const saved = JSON.stringify(store().captureSession());
    store().openFromCompanion(null);
    store().openFromCompanion(JSON.parse(saved));
    expect(foesOf(board())).toHaveLength(1);
    expect(deserializeSession(saved).config.startingSkulls).toEqual(SETUP.skulls);
  });

  it('places a repeated foe once, and takes the last arrival back', () => {
    store().setupFromCompanion(SETUP);
    const foe = { id: '1', foe: 'oreks', location: 'Bone Hills' };
    store().foeFromCompanion(foe);
    store().foeFromCompanion(foe);
    store().foeFromCompanion({ ...foe, id: '2' });
    expect(foesOf(board())).toHaveLength(2);
    store().undoArrival();
    expect(foesOf(board())).toHaveLength(1);

    const adversary = (location: string) =>
      store().foeFromCompanion({ id: location, foe: 'ashstrider', location });
    adversary('Bone Hills');
    adversary('Dayside');
    store().undoArrival();
    expect(adversaryOf(board())?.location).toBe('Bone Hills');
  });
});
