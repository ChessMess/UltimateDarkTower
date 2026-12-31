/**
 * Hooks that give components access to game state without prop-drilling the
 * imperative UDT objects (PRD-00 FR-00.7).
 *
 * Selectors that return a fresh object MUST use `useShallow`, or Zustand v5's
 * default Object.is equality treats every render's new object as a change and
 * loops forever.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PendingPlacement, TokenSelection } from 'ultimatedarktowerboard';
import { pendingOf, skullBag, skullsLeft, type SkullKind } from '@/session';
import { useGameStore } from '@/state/gameStore';
import type { BoardStateSource } from '@/sources/types';
import type { GameSession } from '@/session';

/** The tower's player-facing snapshot: skull-drop count, broken seals, drum positions. */
export function useTowerState() {
  return useGameStore(
    useShallow((s) => ({
      skullDropCount: s.skullDropCount,
      brokenSeals: s.brokenSeals,
      drumPositions: s.drumPositions,
    })),
  );
}

/**
 * The player's "physical" tower actions (PRD-01): drop a skull and break/restore a seal.
 * Drum rotation, lights, and sounds are driven by the official app (PRD-05 bridge), not the
 * player, so they aren't exposed here — `rotateDrum` stays on the store for hydration/bridge.
 */
export function useTowerActions() {
  return useGameStore(
    useShallow((s) => ({
      dropSkull: s.dropSkull,
      dropExtraSkull: s.dropExtraSkull,
      dropDoomSkull: s.dropDoomSkull,
      breakSeal: s.breakSeal,
      restoreSeal: s.restoreSeal,
    })),
  );
}

/** Relay connection status + connect/disconnect (PRD-05 official app bridge). */
export function useRelay() {
  return useGameStore(
    useShallow((s) => ({
      status: s.relayStatus,
      connect: s.connectRelay,
      disconnect: s.disconnectRelay,
    })),
  );
}

/** The active board source, or null until the stage has mounted. */
export function useBoardSource(): BoardStateSource | null {
  return useGameStore((s) => s.boardSource);
}

/** The current board state snapshot, or null until the stage has mounted. */
export function useBoardState() {
  return useGameStore((s) => s.boardState);
}

/** How skulls get collected into the pending pool, plus the setter (PRD-06 skull collection). */
export function useCollectMode() {
  return useGameStore(
    useShallow((s) => ({
      mode: s.collectMode,
      setMode: s.setCollectMode,
    })),
  );
}

/** Where the skulls waiting to be placed came out, as `["east", 2]`, or none if it isn't known. */
export function useSkullSides(kind: SkullKind): [string, number][] {
  const from = useGameStore((s) => {
    const meta = s.boardState?.meta;
    if (kind === 'plain' || kind === 'doom')
      return meta?.[kind === 'doom' ? 'doomFrom' : 'skullsFrom'] as string[] | undefined;
    return (meta?.powerFrom as Record<string, string[]> | undefined)?.[kind];
  });
  const count = new Map<string, number>();
  for (const side of from ?? []) count.set(side, (count.get(side) ?? 0) + 1);
  return [...count];
}

/** The skulls of a kind that await placement, plus the ways to drain/correct the pool. */
export function useSkullPool(kind: SkullKind = 'plain') {
  return useGameStore(
    useShallow((s) => ({
      pending: s.boardState ? pendingOf(s.boardState, kind) : 0,
      placeSkulls: s.placeSkulls,
      adjustPendingSkulls: s.adjustPendingSkulls,
    })),
  );
}

/** How many skulls are left to take, and the correction by hand. */
export function useSkullSupply() {
  return useGameStore(
    useShallow((s) => ({
      left: s.boardState ? skullsLeft(s.boardState, s.skullDropCount) : null,
      adjust: s.adjustSupply,
      swap: s.swapPowerSkull,
    })),
  );
}

/** What's in the skull bag of an Alliances game. */
export function useSkullBag() {
  return useGameStore(
    useShallow((s) => (s.boardState ? skullBag(s.boardState, s.skullDropCount) : null)),
  );
}

/** Board actions (PRD-02): place/move/remove every token kind, skulls, and markers. */
export function useBoardActions() {
  return useGameStore(
    useShallow((s) => ({
      addFoe: s.addFoe,
      placeFoe: s.placeFoe,
      removeFoe: s.removeFoe,
      setFoeStatus: s.setFoeStatus,
      setLevelStatus: s.setLevelStatus,
      placeHero: s.placeHero,
      removeHero: s.removeHero,
      setAdversary: s.setAdversary,
      clearAdversary: s.clearAdversary,
      moveToken: s.moveToken,
      addSkull: s.addSkull,
      removeSkull: s.removeSkull,
      destroyBuilding: s.destroyBuilding,
      restoreBuilding: s.restoreBuilding,
      setMonument: s.setMonument,
      moveColossus: s.moveColossus,
      setOfferings: s.setOfferings,
      setSpaceMarker: s.setSpaceMarker,
    })),
  );
}

/**
 * The currently selected board token (PRD-02 FR-02.9), or null. Subscribes to the stage's
 * selection store (set when a token is clicked in 2D or 3D); re-renders on every change.
 */
export function useBoardSelection(): TokenSelection | null {
  const store = useGameStore((s) => s.boardSelection);
  const subscribe = useCallback(
    (onChange: () => void) => store?.subscribe(onChange) ?? (() => {}),
    [store],
  );
  const getSnapshot = useCallback(() => store?.get() ?? null, [store]);
  return useSyncExternalStore(subscribe, getSnapshot);
}

/** Selects a token on the board, as clicking it does. */
export function useSelectOnBoard() {
  const store = useGameStore((s) => s.boardSelection);
  return useCallback((selection: TokenSelection) => store?.set(selection), [store]);
}

/**
 * "Click a space on the board" for one panel. The stage has a single pick store, and every panel
 * hears its events, so this answers only the clicks its own `arm` asked for. One click ends it,
 * unless `onPick` returns true for another; so do `cancel`, another panel's `arm`, and unmounting.
 */
export function usePickOnBoard(onPick: (location: string) => boolean | void) {
  const store = useGameStore((s) => s.boardLocationPick);
  const mine = useRef<PendingPlacement | null>(null);
  const [armed, setArmed] = useState(false);
  // A ref, so a new callback each render doesn't subscribe again.
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  });
  useEffect(() => {
    if (!store) return;
    const unsubscribe = store.subscribe((event) => {
      if (event.type === 'picked') {
        if (mine.current && !onPickRef.current(event.location)) store.disarm();
        return;
      }
      if (event.type === 'disarmed' || event.pending !== mine.current) mine.current = null;
      setArmed(mine.current !== null);
    });
    return () => {
      unsubscribe();
      if (mine.current) store.disarm();
      mine.current = null;
    };
  }, [store]);
  const arm = useCallback(
    (request: PendingPlacement) => {
      mine.current = request;
      store?.arm(request);
    },
    [store],
  );
  const cancel = useCallback(() => {
    if (mine.current) store?.disarm();
  }, [store]);
  return { ready: store !== null, armed, arm, cancel };
}

/**
 * The whole authoritative session object. It only changes by reference when an action
 * replaces it, so it's safe to derive (e.g. `activeReminders`) with `useMemo` keyed on it.
 */
export function useSession(): GameSession {
  return useGameStore((s) => s.session);
}

/** The current month/turn progress slice. */
export function useProgress() {
  return useGameStore((s) => s.session.progress);
}

/** Turn/month controls + reminder dismissal (PRD-04 FR-04.9). */
export function useProgressActions() {
  return useGameStore(
    useShallow((s) => ({
      advanceTurn: s.advanceTurn,
      retreatTurn: s.retreatTurn,
      goToMonth: s.goToMonth,
      dismissReminder: s.dismissReminder,
    })),
  );
}

/**
 * The per-hero player-board updater (PRD-03). A single stable function reference, so no
 * `useShallow` is needed; callers pass a pure transform from `session/playerBoard`.
 */
export function usePlayerBoardAction() {
  return useGameStore((s) => s.updatePlayerBoard);
}

/** The same for moves that touch a deck too; callers pass a transform from `session/decks`. */
export function useCardsAction() {
  return useGameStore((s) => s.updateCards);
}

/** Whether the window matches a media query, kept up to date. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}
