/**
 * The pending-skull pool's arithmetic (collect → assign → destroy-at-4 → pool never
 * negative), exercised through the real store + a real ManualBoardSource/BoardStateController
 * — not a fake, since the destroy rule (ManualBoardSource.destroyIfFull) is part of what's
 * under test.
 */
import { describe, expect, it, vi } from 'vitest';
import { BoardStateController, buildingAt, skullsAt } from 'ultimatedarktowerboard';
import { activeReminders, skullsLeft } from '@/session';
import { ManualBoardSource } from '@/sources/ManualBoardSource';

vi.mock('@/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/session')>();
  return {
    ...actual,
    saveToLocalStorage: vi.fn(),
    downloadSession: vi.fn(),
    copySessionToClipboard: vi.fn().mockResolvedValue(undefined),
  };
});

const { useGameStore } = await import('./gameStore');

function registerFreshBoard() {
  const board = new ManualBoardSource(new BoardStateController());
  useGameStore.getState().registerBoard(board, {} as never, {} as never);
  return board;
}

it('reminds the home hero of the corruption when a building falls, and again if it is rebuilt', () => {
  registerFreshBoard();
  const store = useGameStore.getState();
  store.newGame({
    ...useGameStore.getState().session.config,
    heroes: [{ heroId: 'relic-hunter', homeKingdom: 'north' }],
    autoPlaceSkulls: false,
  });
  const fallen = () => {
    const { session, boardState } = useGameStore.getState();
    return activeReminders(session, boardState).filter((r) => r.id.startsWith('fallen-'));
  };
  store.addSkull('Dayside', 3);
  expect(fallen()).toEqual([]);
  store.addSkull('Dayside', 1);
  store.addSkull('Arkartus', 4); // in the west, which nobody calls home
  expect(fallen().map((r) => r.text)).toEqual([
    'Dayside is destroyed — Relic Hunter gains a corruption.',
  ]);

  store.dismissReminder('fallen-Dayside');
  expect(fallen()).toEqual([]);
  store.restoreBuilding('Dayside');
  store.addSkull('Dayside', 4);
  expect(fallen()).toHaveLength(1);
});

describe('skull pool arithmetic', () => {
  it('a building an event destroys takes only the skulls on it out of the game', () => {
    registerFreshBoard();
    const store = useGameStore.getState();
    const left = () => skullsLeft(useGameStore.getState().boardState!, 0);
    store.addSkull('Dayside', 1);
    const before = left();
    store.destroyBuilding('Dayside');
    expect(left()).toBe(before);
    store.restoreBuilding('Dayside');
    expect(left()).toBe(before + 1);
  });

  it('collect fills the pool, assign drains it, and destroy-at-4 empties the building', () => {
    registerFreshBoard();

    useGameStore.getState().collectSkulls(3);
    expect(useGameStore.getState().boardState?.meta?.skullsPending).toBe(3);
    expect(useGameStore.getState().boardState?.meta?.skullsCollected).toBe(3);

    useGameStore.getState().placeSkulls({ Dayside: 2 });
    expect(useGameStore.getState().boardState?.meta?.skullsPending).toBe(1);
    expect(skullsAt(useGameStore.getState().boardState!, 'Dayside')).toBe(2);
    expect(buildingAt(useGameStore.getState().boardState!, 'Dayside').destroyed).toBe(false);

    // Over-assigning past the remaining pool (2 more against 1 left) still destroys the
    // building at its 4th skull — the store trusts the caller's assignment map — but the
    // pool itself never goes negative.
    useGameStore.getState().placeSkulls({ Dayside: 2 });
    expect(skullsAt(useGameStore.getState().boardState!, 'Dayside')).toBe(0);
    expect(buildingAt(useGameStore.getState().boardState!, 'Dayside').destroyed).toBe(true);
    expect(useGameStore.getState().boardState?.meta?.skullsPending).toBe(0);
  });

  it('remembers which kingdoms the waiting skulls came out in, until each is placed', () => {
    registerFreshBoard();
    const from = () => useGameStore.getState().boardState?.meta?.skullsFrom;
    useGameStore.getState().collectSkulls(3, { plain: ['east', 'north', 'east'] });
    useGameStore.getState().placeSkulls({ Duwani: 1 }); // in the east
    expect(from()).toEqual(['north', 'east']);
    useGameStore.getState().placeSkulls({ Dayside: 1, Duwani: 1 });
    expect(from()).toEqual([]);
  });

  it('adjustPendingSkulls corrects the pool without touching skullsCollected, and never goes negative', () => {
    registerFreshBoard();

    useGameStore.getState().adjustPendingSkulls(-5);
    expect(useGameStore.getState().boardState?.meta?.skullsPending).toBe(0);
    expect(useGameStore.getState().boardState?.meta?.skullsCollected ?? 0).toBe(0);

    useGameStore.getState().adjustPendingSkulls(2);
    expect(useGameStore.getState().boardState?.meta?.skullsPending).toBe(2);
    expect(useGameStore.getState().boardState?.meta?.skullsCollected ?? 0).toBe(0);
  });

  it('counts the skulls left as they move', () => {
    registerFreshBoard();
    const { towerSource, ...store } = useGameStore.getState();
    const left = () =>
      skullsLeft(useGameStore.getState().boardState!, towerSource.getSkullDropCount());
    const dropped = towerSource.getSkullDropCount();
    store.collectSkulls(dropped); // whatever earlier tests left in the tower
    store.adjustPendingSkulls(-dropped);
    store.adjustSupply(24 - left());
    expect(left()).toBe(24);

    store.dropSkull();
    store.dropSkull();
    expect(left()).toBe(22);
    store.collectSkulls(1);
    store.placeSkulls({ Dayside: 1 });
    expect(left()).toBe(22);
    // One picked up by hand was already out of the supply.
    store.adjustPendingSkulls(1);
    expect(left()).toBe(22);
    store.adjustPendingSkulls(-5);
    expect(left()).toBe(22);

    store.addSkull('Dayside', 2);
    expect(left()).toBe(20);
    store.addSkull('Dayside', 1); // destroyed: all 4 leave the game
    expect(left()).toBe(19);
    store.addSkull('Bone Hills', 2);
    store.removeSkull('Bone Hills', 2); // cleansed
    expect(left()).toBe(19);
    store.adjustSupply(-6);
    expect(left()).toBe(13);
    store.adjustSupply(-50);
    expect(left()).toBe(0);
    store.adjustSupply(1);
    expect(left()).toBe(1);
  });

  it('collectSkulls / placeSkulls / adjustPendingSkulls no-op without a registered board', () => {
    useGameStore.getState().unregisterBoard();
    expect(() => useGameStore.getState().collectSkulls(1)).not.toThrow();
    expect(() => useGameStore.getState().placeSkulls({ Dayside: 1 })).not.toThrow();
    expect(() => useGameStore.getState().adjustPendingSkulls(1)).not.toThrow();
  });
});
