/**
 * The single store the React tree reads from. It subscribes to the active state
 * sources and projects primitive snapshots (so React re-renders on change), and
 * exposes actions that delegate to the sources. Components never touch a source or
 * the UDT board controller directly — they go through this store.
 */
import { create } from 'zustand';
import type {
  BoardState,
  FoeLevel,
  FoeStatus,
  LocationPickStore,
  SelectionStore,
} from 'ultimatedarktowerboard';
import { adversaryOf, markersAt } from 'ultimatedarktowerboard';
import type { SkullPose } from 'ultimatedarktowerdisplay/physics';
import { ManualTowerSource } from '@/sources/ManualTowerSource';
import { BridgeTowerSource, type RelayStatus } from '@/sources/BridgeTowerSource';
import type { BoardStateSource, SealRef, TowerStateSource, Unsubscribe } from '@/sources/types';
import {
  CompanionLink,
  companionOrigin,
  type CompanionFoe,
  type CompanionSetup,
  type CompanionStatus,
} from '@/link/companionLink';
import { by, log } from '@/log';
import { fighting, paid, type Fight, type Offer } from '@/lib/advantages';
import { POWER_SKULLS_IN_BOX } from '@/lib/powerSkulls';
import { builtAt, foundationAt, foundationId, OFFERINGS, takesSkulls } from '@/lib/monuments';
import {
  ADVERSARY_ROSTER,
  BOARD_LOCATIONS,
  FOE_BY_ID,
  FOE_STATUSES,
  MONUMENT_CARDS,
} from '@/lib/udtData';
import { statusForLevel } from '@/features/board/boardData';
import { nextFoeId } from '@/features/board/foeId';
import { isMarker } from '@/features/board/markers';
import {
  applyGameSession,
  captureSession,
  clearLocalStorage,
  copySessionToClipboard,
  createDefaultConfig,
  createNewGameSession,
  createPlayerBoard,
  dealStartingCards,
  drawSkull,
  deserializeSession,
  downloadSession,
  fallenId,
  GameSessionLoadError,
  homeCitadelFor,
  nextTurn,
  parseSessionText,
  plusPower,
  POWER_SKULLS,
  pendingOf,
  powerCount,
  passTurn,
  previousTurn,
  saveToLocalStorage,
  MONTHS,
  setMonth as setMonthOnProgress,
  skullBag,
  STORAGE_KEY,
  sumPower,
  type GameConfig,
  type GameSession,
  type PlayerBoard,
  type Kingdom,
  type PowerCount,
  type PowerSkull,
  type SkullKind,
} from '@/session';

interface GameStore {
  // --- sources (swap the board one for a Network source later; UI is unchanged) ---
  readonly towerSource: TowerStateSource;
  boardSource: BoardStateSource | null;

  /**
   * The stage's UI-only stores (PRD-02 FR-02.2): the selected token and the armed
   * "click a space to place" flow. Kept separate from `BoardState`; null until the
   * stage mounts. The board palette/inspector read these.
   */
  boardSelection: SelectionStore | null;
  boardLocationPick: LocationPickStore | null;

  // --- projected snapshots (primitives / fresh refs so selectors update) ---
  skullDropCount: number;
  brokenSeals: SealRef[];
  /** Where the skulls in the tower last lay at rest. Written by the stage, saved with the game. */
  skullPoses: SkullPose[];
  /** The sides the last skulls to land on the board came out on. A new list each time. */
  skullsFell: Kingdom[];
  /** They lie there until this time (`performance.now()`), for the view to visit them. */
  skullsLieUntil: number;
  /** False from a game's loading until the stage has put `skullPoses` in the 3D tower. */
  skullsPlaced: boolean;
  drumPositions: [number, number, number];
  boardState: BoardState | null;
  /** Goes up each time a game takes the place of another, even an earlier save of the same one. */
  gamesOpened: number;

  /**
   * A session's board state waiting for a board to mount (boot restore, or the gap
   * left by `unregisterBoard` during a stage remount). Distinct from `boardState`,
   * which means "the live board's current state" and gates `BoardPalette`'s ready
   * check — leaving a stale value there would report a dead board as ready.
   */
  pendingBoardState: BoardState | null;

  /**
   * The non-live parts of the game (meta / config / progress / playerBoards) are the
   * authoritative copy here; its `tower`/`board` fields are a last snapshot and are
   * ignored when capturing (live tower/board come from the sources). PRD-03/04 will add
   * granular config/progress/playerBoard update actions.
   */
  session: GameSession;

  /**
   * A localStorage save `loadSession` refused because it failed to deserialize — most often
   * an older `schemaVersion` (see `GAME_SESSION_SCHEMA_VERSION`'s v3 note). Non-null shows
   * `StaleSessionDialog`, carrying the untouched raw bytes so the app can offer a download
   * before the only option left is to discard them — there is no migration path.
   */
  staleSession: { raw: string; error: GameSessionLoadError } | null;
  dismissStaleSession(): void;
  /** Clears the stale save from localStorage. Irreversible — the dialog is the last chance to download it. */
  discardStaleSession(): void;

  // --- board registration (called by the stage wrapper on mount) ---
  registerBoard(
    source: BoardStateSource,
    selection: SelectionStore,
    locationPick: LocationPickStore,
  ): void;
  unregisterBoard(): void;

  // --- whole-game save / load / share (PRD-04) ---
  /** Build the single portable GameSession from `session` (base) + live sources. */
  captureSession(): GameSession;
  /** Start a new game from a config: hydrate sources + replace base. */
  newGame(config: GameConfig, name?: string): void;
  /** Restart the current game from its config (fresh tower/board/progress, same id/name). */
  resetSession(): void;
  saveSession(): void;
  /** Load from localStorage; returns false if there was no save. */
  loadSession(): boolean;
  exportSession(): void;
  copySession(): Promise<void>;
  importSessionText(text: string): void;

  // --- turn / month progress (PRD-04 FR-04.9) ---
  advanceTurn(): void;
  retreatTurn(): void;
  goToMonth(month: number): void;
  dismissReminder(id: string): void;

  // --- player boards (PRD-03) ---
  /** Replace one hero's player board via a pure transform (see `session/playerBoard`). */
  updatePlayerBoard(heroId: string, fn: (pb: PlayerBoard) => PlayerBoard): void;
  /** Move cards between the decks and the heroes (see `session/decks`). */
  updateCards(fn: (session: GameSession) => GameSession): void;

  // --- tower actions ---
  dropSkull(): void;
  /** For a battle card or event that asks for one: a companion app isn't told, as it would end the turn. */
  dropExtraSkull(): void;
  /** Covenant's: it ends no turn, and comes from its own supply. */
  dropDoomSkull(): void;
  breakSeal(seal: SealRef): void;
  restoreSeal(seal: SealRef): void;
  rotateDrum(drumIndex: 0 | 1 | 2, position: 0 | 1 | 2 | 3): void;

  /**
   * How skulls that fall out of the tower get collected into the pending pool: `'auto'`
   * sweeps them off the board floor, `'click'` collects one on click, `'off'` disables both
   * (the assign dialog's pool stepper is the only way in). A machine preference, not game
   * state — seeded from and written to `localStorage`, not the session.
   */
  collectMode: 'auto' | 'click' | 'off';
  setCollectMode(mode: 'auto' | 'click' | 'off'): void;
  /**
   * Move `n` skulls from the physics sim into the pending pool (`BoardState.meta.skullsPending`).
   * Reads the board source directly rather than the store's `boardState` mirror so a rapid
   * collect can't race a just-applied `addSkull`.
   */
  collectSkulls(
    n: number,
    /** The sides they came out on, which say whose kingdom they go in. The rest are regular ones. */
    from?: Partial<Record<SkullKind, Kingdom[]>>,
  ): void;
  /**
   * Assign pending skulls to buildings: `{location: count}`. Runs the destroy rule per
   * building (via `addSkull`) and removes the total from the pending pool in one meta write.
   */
  placeSkulls(assignments: Record<string, number>, kind?: SkullKind): void;
  /**
   * Manually correct the pending pool by `delta` (clamped at 0) without touching the
   * cumulative `skullsCollected` counter. The escape hatch for skulls the physics sim lost
   * uncounted (an OOB despawn, or a drop refused past `skull.maxCount`) — not a placement.
   */
  adjustPendingSkulls(delta: number): void;
  /** A skull that fell on a side with no building left goes back to its supply. */
  returnSkull(kind: SkullKind, side: string): void;
  /** Correct the supply by hand: some quests take skulls out of the game. It stays within what's left. */
  adjustSupply(delta: number): void;
  /** Swap a regular skull in the bag for a power skull, or back: some cards do. */
  swapPowerSkull(kind: PowerSkull, delta: 1 | -1): void;

  // --- official app bridge (PRD-05) ---
  /** Where the relay connection stands. Drives `BridgePanel`. */
  relayStatus: RelayStatus;
  /** Connect to a relay host so the official app drives the tower. */
  connectRelay(url: string): Promise<void>;
  disconnectRelay(): void;

  // --- companion app link ---
  /** `off` when no companion app opened this page, or before Start is clicked. */
  companionStatus: CompanionStatus;
  startCompanion(): void;
  /** Open a game the companion kept for us, or a fresh one for `null`. Throws if it can't be read. */
  openFromCompanion(saved: unknown): void;
  /** Lay out the companion's new game, all but the heroes, unless this one already is. */
  setupFromCompanion(setup: Partial<CompanionSetup>): void;
  /** Put the heroes in a game under way, without disturbing the rest of the board. */
  chooseHeroes(heroes: GameConfig['heroes']): void;
  /** Place a foe, the adversary or a token that the companion says arrives. */
  foeFromCompanion(foe: CompanionFoe): void;
  /** A foe the companion says was defeated leaves the board. */
  foeGoneFromCompanion(tokenId: string): void;
  /** The last of those, until dismissed. The adversary has no `tokenId`, but maybe `from`: where it stood before. */
  arrival: { tokenId?: string; foe: string; location: string; from?: string } | null;
  /** Which Monuments the companion says are built (1) or destroyed (2). Each change is applied once. */
  monumentsFromCompanion(states: Record<string, unknown>): void;
  /** Takes off the quest and dungeon tokens that aren't among those still open. */
  questsFromCompanion(open: unknown[]): void;
  dismissArrival(): void;
  undoArrival(): void;
  /** The month and turn are the companion's. */
  turnFromCompanion(month: number, turn: number): void;
  /** Each foe type's status, as an index into `FOE_STATUSES`. */
  statusFromCompanion(levels: Record<string, unknown>): void;
  /** Whether the companion's game would take a skull now. */
  dropsAllowed: boolean;
  /** The companion has a battle on: a skull dropped now is for its card. */
  battling: boolean;
  /** That battle, for counting its hero's advantages. */
  fight: Fight | null;
  /** How often each card was used for more in it, by name. */
  used: Record<string, number>;
  /** The fighting hero spends a card for more advantages. */
  spendOffer(heroId: string, offer: Offer): void;
  /** How the companion's game ended, if it has. */
  ended: 'won' | 'lost' | null;

  // --- board actions (PRD-02) ---
  /** A new foe, with its level's status and an id of its own. */
  addFoe(foe: string, location: string): void;
  placeFoe(foeId: string, foe: string, location: string, status?: FoeStatus): void;
  removeFoe(foeId: string): void;
  setFoeStatus(foeId: string, status: FoeStatus): void;
  /**
   * Cascade a status to every currently-placed foe of `level` and remember it for the next
   * placement (real-rules: threat status applies to a whole level, not a single foe). Stored in
   * `BoardState.meta.levelStatus` so it's settable independent of what's currently placed, and
   * round-trips with the session for free.
   */
  setLevelStatus(level: FoeLevel, status: FoeStatus): void;
  /** Place a hero; the owning kingdom is looked up from the session config for token color. */
  placeHero(heroId: string, location: string): void;
  removeHero(heroId: string): void;
  setAdversary(id: string, location?: string): void;
  clearAdversary(): void;
  moveToken(id: string, location: string): void;
  /** Without a `kind`, each is drawn from the supply. */
  addSkull(location: string, n?: number, kind?: SkullKind): void;
  removeSkull(location: string, n?: number, kind?: SkullKind): void;
  /** Some events destroy a building outright. Only the skulls on it leave the game with it. */
  destroyBuilding(location: string): void;
  restoreBuilding(location: string): void;
  setMonument(location: string, monument: string | null): void;
  moveColossus(from: string, to: string): void;
  /** The offerings on a Monument's foundation. */
  setOfferings(monument: string, n: number): void;
  setSpaceMarker(location: string, marker: string, on: boolean): void;
}

/**
 * One tower source for the app's lifetime. `BridgeTowerSource` wraps the manual
 * one rather than replacing it (PRD-05): disconnected it behaves exactly like the
 * MVP's `ManualTowerSource`, connected the official app drives it — and the 3D
 * stage, which captures this object once at mount, never has to be rewired.
 */
const towerSource = new BridgeTowerSource(new ManualTowerSource());

/** Set when a companion app opened this page: the table is then its tower. */
const origin = companionOrigin(window.location.search, Boolean(window.opener));
export const companionLink =
  origin === null
    ? null
    : new CompanionLink({
        opener: window.opener as Window,
        origin,
        source: towerSource,
        loadSounds: () => import('@/link/sounds'),
        onStatus: (companionStatus) => useGameStore.setState({ companionStatus }),
        load: (saved) => useGameStore.getState().openFromCompanion(saved),
        capture: () => {
          const s = useGameStore.getState();
          return s.boardSource ? s.captureSession() : null; // no board to read until it mounts
        },
        setup: (setup) => useGameStore.getState().setupFromCompanion(setup),
        foe: (foe) => useGameStore.getState().foeFromCompanion(foe),
        gone: (id) => useGameStore.getState().foeGoneFromCompanion(id),
        turn: (month, turn) => useGameStore.getState().turnFromCompanion(month, turn),
        status: (levels) => useGameStore.getState().statusFromCompanion(levels),
        monuments: (states) => useGameStore.getState().monumentsFromCompanion(states),
        quests: (open) => useGameStore.getState().questsFromCompanion(open),
        onDrops: (dropsAllowed, battling) => useGameStore.setState({ dropsAllowed, battling }),
        over: (won) => useGameStore.setState({ ended: won ? 'won' : 'lost' }),
        battle: (fight) =>
          useGameStore.setState((s) => ({ fight, used: fight?.id === s.fight?.id ? s.used : {} })),
        advantages: () => {
          const { session, boardState, fight } = useGameStore.getState();
          return fight && boardState && fighting(session, boardState, fight);
        },
      });

let boardUnsub: Unsubscribe | null = null;

const COLLECT_MODE_STORAGE_KEY = 'udtd.skullCollectMode';
type CollectMode = 'auto' | 'click' | 'off';

function loadCollectMode(): CollectMode {
  const raw = localStorage.getItem(COLLECT_MODE_STORAGE_KEY);
  return raw === 'auto' || raw === 'click' || raw === 'off' ? raw : 'auto';
}

type Sides = Partial<Record<SkullKind, Kingdom[]>>;
/** Where the skulls waiting to be placed came out, by kind. */
const sidesOf = (board: BoardState): Sides => ({
  plain: board.meta?.skullsFrom as Kingdom[] | undefined,
  doom: board.meta?.doomFrom as Kingdom[] | undefined,
  ...(board.meta?.powerFrom as Sides | undefined),
});
const withSides = ({ plain, doom, ...power }: Sides) => ({
  skullsFrom: plain ?? [],
  ...(doom && { doomFrom: doom }),
  ...(Object.keys(power).length > 0 && { powerFrom: power }),
});
/** One of each on the board. */
const QUEST_TOKENS = ['main-goal', 'adversary-quest', 'companion-quest', 'guild-quest'];

const metaCount = (board: BoardState, key: string): number =>
  (board.meta?.[key] as number | undefined) ?? 0;

/** Replace a session's progress, stamping `updatedAt`. Keeps progress edits immutable. */
function withProgress(session: GameSession, progress: GameSession['progress']): GameSession {
  return {
    ...session,
    progress,
    meta: { ...session.meta, updatedAt: new Date().toISOString() },
  };
}

export const useGameStore = create<GameStore>((set, get) => {
  /**
   * Hydrate the live sources from a session and install it as the base. When the board
   * isn't mounted yet (boot restore, or between an unmount and remount), park its state
   * in `pendingBoardState` so `registerBoard` can apply it the moment a board exists.
   */
  const applySession = (session: GameSession) => {
    const board = get().boardSource;
    set({
      gamesOpened: get().gamesOpened + 1,
      ended: null,
      skullPoses: session.tower.skulls ?? [],
      skullsPlaced: false,
    });
    applyGameSession(session, towerSource, board);
    set(board ? { session } : { session, pendingBoardState: session.board });
  };
  /** The same for a game opened here: the companion's seals and drums then go over it. */
  const openHere = (session: GameSession) => {
    applySession(session);
    companionLink?.ready();
  };

  /** Drop a skull drawn from the supply. Its kind is noted first: the 3D tower asks as it appears. */
  const dropDrawn = () => {
    const source = get().boardSource;
    const board = source?.getState();
    const kind = board ? drawSkull(board, towerSource.getSkullDropCount()) : 'plain';
    if (source && board && kind !== 'plain') {
      const powerDropped = plusPower(powerCount(board, 'powerDropped'), { [kind]: 1 });
      source.load({ ...board, meta: { ...board.meta, powerDropped } });
    }
    towerSource.dropSkull();
  };

  /** Takes `n` fallen skulls of a kind off those waiting for a building: first the ones that came out on these sides. */
  const settle = (kind: SkullKind, onSides: (string | undefined)[], n: number) => {
    const source = get().boardSource!;
    const board = source.getState();
    const sides = sidesOf(board);
    const from = [...(sides[kind] ?? [])];
    for (const side of onSides) {
      const at = from.findIndex((s) => s === side);
      if (at >= 0) from.splice(at, 1);
    }
    const pool = kind === 'doom' ? 'doomPending' : 'skullsPending';
    const power =
      kind === 'plain' || kind === 'doom'
        ? undefined
        : plusPower(powerCount(board, 'powerPending'), { [kind]: n }, -1);
    const left = pendingOf(board, kind) - n;
    source.load({
      ...board,
      meta: {
        ...board.meta,
        ...withSides({ ...sides, [kind]: left > 0 ? from : [] }),
        [pool]: Math.max(0, metaCount(board, pool) - n),
        ...(power && { powerPending: power }),
      },
    });
  };

  /** A building that stands again can fall again, so a dismissed reminder of its fall is forgotten. */
  const forgetFallen = (location: string) => {
    const { session } = get();
    const dismissed = session.progress.dismissedReminders?.filter(
      (id) => id !== fallenId(location),
    );
    set({ session: withProgress(session, { ...session.progress, dismissedReminders: dismissed }) });
  };

  return {
    towerSource,
    boardSource: null,
    boardSelection: null,
    boardLocationPick: null,

    skullDropCount: towerSource.getSkullDropCount(),
    brokenSeals: towerSource.getBrokenSeals(),
    skullPoses: [],
    skullsFell: [],
    skullsLieUntil: 0,
    skullsPlaced: false,
    gamesOpened: 0,
    drumPositions: [
      towerSource.getState().drum[0].position,
      towerSource.getState().drum[1].position,
      towerSource.getState().drum[2].position,
    ],
    boardState: null,
    pendingBoardState: null,

    collectMode: loadCollectMode(),
    setCollectMode(mode) {
      localStorage.setItem(COLLECT_MODE_STORAGE_KEY, mode);
      set({ collectMode: mode });
    },
    collectSkulls(n, from = {}) {
      const source = get().boardSource;
      if (!source || n <= 0) return;
      const board = source.getState();
      const doom = from.doom?.length ?? 0;
      const sides = sidesOf(board);
      for (const [kind, out] of Object.entries(from) as [SkullKind, Kingdom[]][])
        sides[kind] = [...(sides[kind] ?? []), ...out];
      const power: PowerCount = {};
      for (const kind of POWER_SKULLS) if (from[kind]) power[kind] = from[kind].length;
      const next = {
        ...board,
        meta: {
          ...board.meta,
          ...withSides(sides),
          skullsPending: metaCount(board, 'skullsPending') + n - doom,
          skullsCollected: metaCount(board, 'skullsCollected') + n,
          ...(doom > 0 && {
            doomPending: metaCount(board, 'doomPending') + doom,
            doomCollected: metaCount(board, 'doomCollected') + doom,
          }),
          ...(sumPower(power) > 0 && {
            powerPending: plusPower(powerCount(board, 'powerPending'), power),
            powerCollected: plusPower(powerCount(board, 'powerCollected'), power),
          }),
        },
      };
      by(get().collectMode === 'auto' ? 'table' : 'player', () => source.load(next));
    },
    placeSkulls(assignments, kind = 'plain') {
      const source = get().boardSource;
      if (!source) return;
      const before = source.getState();
      let total = 0;
      for (const [location, n] of Object.entries(assignments)) {
        if (n <= 0 || !takesSkulls(before, location)) continue;
        source.addSkull(location, n, kind);
        total += n;
      }
      if (total <= 0) return;
      settle(
        kind,
        Object.entries(assignments).flatMap(([location, n]) =>
          Array<string | undefined>(Math.max(0, n)).fill(
            BOARD_LOCATIONS.find((l) => l.name === location)?.kingdom,
          ),
        ),
        total,
      );
    },
    returnSkull(kind, side) {
      const board = get().boardState;
      if (board && pendingOf(board, kind) > 0) settle(kind, [side], 1);
    },
    adjustPendingSkulls(delta) {
      const source = get().boardSource;
      if (!source) return;
      const board = source.getState();
      const pending = (board.meta?.skullsPending as number | undefined) ?? 0;
      const offset = (board.meta?.supplyOffset as number | undefined) ?? 0;
      const next = Math.max(sumPower(powerCount(board, 'powerPending')), pending + delta);
      source.load({
        ...board,
        // These came from the tower, not the supply.
        meta: { ...board.meta, skullsPending: next, supplyOffset: offset + next - pending },
      });
    },
    adjustSupply(delta) {
      const source = get().boardSource;
      if (!source) return;
      const board = source.getState();
      const left = skullBag(board, towerSource.getSkullDropCount()).plain;
      const offset = (board.meta?.supplyOffset as number | undefined) ?? 0;
      source.load({
        ...board,
        meta: { ...board.meta, supplyOffset: offset + Math.max(-left, delta) },
      });
    },
    swapPowerSkull(kind, delta) {
      const source = get().boardSource;
      if (!source) return;
      const board = source.getState();
      const bag = skullBag(board, towerSource.getSkullDropCount());
      if (!bag[delta > 0 ? 'plain' : kind]) return;
      const powerInGame = plusPower(powerCount(board, 'powerInGame'), { [kind]: 1 }, delta);
      source.load({ ...board, meta: { ...board.meta, powerInGame } });
    },

    session: createNewGameSession(createDefaultConfig()),
    staleSession: null,

    dismissStaleSession() {
      set({ staleSession: null });
    },
    discardStaleSession() {
      clearLocalStorage();
      set({ staleSession: null });
    },

    registerBoard(source, selection, locationPick) {
      // Read before subscribing: `subscribe` calls its listener synchronously with the
      // source's (empty) starting state, which would otherwise stomp what we're restoring.
      const pending = get().pendingBoardState;
      boardUnsub?.();
      boardUnsub = source.subscribe((state) => set({ boardState: state }));
      set({
        boardSource: source,
        boardSelection: selection,
        boardLocationPick: locationPick,
        pendingBoardState: null,
      });
      if (pending) source.load(pending);
    },
    unregisterBoard() {
      boardUnsub?.();
      boardUnsub = null;
      get().boardSource?.dispose();
      set({
        boardSource: null,
        boardState: null,
        boardSelection: null,
        boardLocationPick: null,
        // Survive a remount (StrictMode's dev double-mount, HMR) — a fresh
        // ManualBoardSource starts empty and needs this to come back.
        pendingBoardState: get().boardState,
      });
    },

    dropSkull: () => {
      log('move', 'skull', { drop: 'turn' });
      companionLink?.share(); // as it stands before the drop
      dropDrawn();
      // Off until the companion has seen to this one, and says so. What arrived last turn is old news.
      set({ dropsAllowed: false, arrival: null });
      companionLink?.skull();
    },
    dropExtraSkull() {
      log('move', 'skull', { drop: 'extra' });
      dropDrawn();
    },
    dropDoomSkull() {
      const source = get().boardSource;
      if (!source) return;
      log('move', 'skull', { drop: 'doom' });
      const board = source.getState();
      // Counted first: the 3D tower asks which kind it is as the skull appears.
      const doomDropped = metaCount(board, 'doomDropped') + 1;
      source.load({ ...board, meta: { ...board.meta, doomDropped } });
      towerSource.dropSkull();
    },
    breakSeal: (seal) => by('player', () => towerSource.breakSeal(seal)),
    restoreSeal: (seal) => by('player', () => towerSource.restoreSeal(seal)),
    rotateDrum: (drumIndex, position) => towerSource.rotateDrum(drumIndex, position),

    relayStatus: towerSource.status,
    connectRelay: (url) => towerSource.connect(url),
    disconnectRelay: () => towerSource.disconnect(),

    companionStatus: 'off',
    fight: null,
    used: {},
    startCompanion: () => companionLink?.start(),
    openFromCompanion(saved) {
      applySession(
        saved === null
          ? // Bare until its `setup` says which buildings start with skulls.
            createNewGameSession({ ...createDefaultConfig(), autoPlaceSkulls: false })
          : deserializeSession(JSON.stringify(saved)),
      );
      set({ arrival: null });
    },
    setupFromCompanion({ seed, difficulty, players, adversary, foes, skulls, monuments, power }) {
      if (typeof seed !== 'string' || !seed) return;
      // It comes again each time this page reloads.
      if (get().session.config.seed) return log('link', 'setup not needed');
      const foe = (i: number) => (Array.isArray(foes) && FOE_BY_ID[foes[i]] ? foes[i] : null);
      const each = Number(skulls?.each);
      const session = createNewGameSession({
        ...createDefaultConfig(),
        seed,
        difficulty: difficulty === 'Gritty' ? 'Gritty' : 'Heroic',
        playerCount: Math.min(4, Math.max(1, Math.trunc(Number(players)) || 1)),
        adversary: ADVERSARY_ROSTER.some((a) => a.id === adversary) ? adversary! : null,
        foes: { level2: foe(0), level3: foe(1), level4: foe(2) },
        startingSkulls: {
          on: Array.isArray(skulls?.on) ? skulls.on : [],
          each: Number.isInteger(each) && each > 0 && each < 4 ? each : 0,
        },
        ...(Array.isArray(monuments) && {
          expansions: ['covenant'],
          monuments: monuments.flatMap(({ id, location }) =>
            MONUMENT_CARDS.some((m) => m.id === id) &&
            BOARD_LOCATIONS.some((l) => l.name === location && l.building)
              ? [{ id, location }]
              : [],
          ),
        }),
        ...(power &&
          typeof power === 'object' && {
            expansions: ['alliances'],
            powerSkulls: Object.fromEntries(
              POWER_SKULLS.map((kind) => {
                const n = power[kind];
                return [kind, Number.isInteger(n) && n! >= 0 && n! <= POWER_SKULLS_IN_BOX ? n : 0];
              }),
            ),
          }),
      });
      // The tower is the companion's, and may already be lit.
      session.tower = {
        state: towerSource.getState(),
        brokenSeals: towerSource.getBrokenSeals(),
        skulls: get().skullPoses,
      };
      applySession(session);
    },
    chooseHeroes(heroes) {
      const { session, boardSource } = get();
      set({
        session: dealStartingCards({
          ...session,
          config: { ...session.config, heroes, playerCount: heroes.length },
          playerBoards: heroes.map((h) => createPlayerBoard(h.heroId, h.homeKingdom)),
        }),
      });
      for (const h of heroes) {
        const citadel = homeCitadelFor(h.homeKingdom);
        if (citadel) boardSource?.placeHero(h.heroId, citadel, h.homeKingdom);
      }
    },
    arrival: null,
    foeFromCompanion({ id, foe, location }) {
      const { boardSource, boardState, boardSelection } = get();
      if (!boardSource || !boardState || !BOARD_LOCATIONS.some((l) => l.name === location)) return;
      if (ADVERSARY_ROSTER.some((a) => a.id === foe)) {
        const from = adversaryOf(boardState)?.location;
        if (from === location) return;
        boardSource.setAdversary(foe, location);
        set({ arrival: { foe, location, from } });
        return boardSelection?.set({ kind: 'adversary', id: foe, location });
      }
      if (isMarker(foe)) {
        if (markersAt(boardState, location).includes(foe)) return;
        // A quest's token moves on to the new quest.
        const from = QUEST_TOKENS.includes(foe)
          ? BOARD_LOCATIONS.find((l) => markersAt(boardState, l.name).includes(foe))?.name
          : undefined;
        if (from) boardSource.setSpaceMarker(from, foe, false);
        boardSource.setSpaceMarker(location, foe, true);
        set({ arrival: { foe, location, from } });
        return boardSelection?.set({ kind: 'marker', id: foe, location });
      }
      const tokenId = `${foe}-c${id}`;
      const level = FOE_BY_ID[foe]?.level;
      if (!level || tokenId in boardState.tokens) return;
      const status = boardState.meta?.levelStatus as Partial<Record<FoeLevel, FoeStatus>>;
      boardSource.placeFoe(tokenId, foe, location, status?.[level]);
      set({ arrival: { tokenId, foe, location } });
      boardSelection?.set({ kind: 'foe', id: tokenId, location });
    },
    foeGoneFromCompanion(tokenId) {
      const { arrival, boardSource, boardState, boardSelection } = get();
      if (boardState?.tokens[tokenId]?.typeId !== 'foe') return;
      if (boardSelection?.get()?.id === tokenId) boardSelection.set(null);
      if (arrival?.tokenId === tokenId) set({ arrival: null });
      boardSource?.removeFoe(tokenId);
    },
    dismissArrival: () => set({ arrival: null }),
    undoArrival() {
      const { arrival, boardSource, boardSelection } = get();
      if (!arrival || !boardSource) return;
      if (isMarker(arrival.foe)) {
        boardSource.setSpaceMarker(arrival.location, arrival.foe, false);
        if (arrival.from) boardSource.setSpaceMarker(arrival.from, arrival.foe, true);
      } else if (arrival.tokenId) boardSource.removeFoe(arrival.tokenId);
      else if (arrival.from) boardSource.setAdversary(arrival.foe, arrival.from);
      else boardSource.clearAdversary();
      boardSelection?.set(null);
      set({ arrival: null });
    },
    turnFromCompanion(month, turn) {
      const { session } = get();
      const { progress } = session;
      if (month > MONTHS || (progress.month === month && progress.turn === turn)) return;
      set({ session: withProgress(session, passTurn(session, { ...progress, month, turn })) });
    },
    statusFromCompanion(levels) {
      for (const [foe, n] of Object.entries(levels)) {
        const level = FOE_BY_ID[foe]?.level;
        const status = FOE_STATUSES[n as number];
        const { boardState } = get();
        if (
          level &&
          status &&
          boardState &&
          statusForLevel(boardState, level as FoeLevel) !== status
        )
          get().setLevelStatus(level as FoeLevel, status);
      }
    },
    questsFromCompanion(open) {
      const { boardSource } = get();
      if (!boardSource) return;
      const stays = (marker: string, at: string) =>
        open.some((o) => Array.isArray(o) && o[0] === marker && (o[1] === null || o[1] === at));
      for (const { name } of BOARD_LOCATIONS)
        for (const m of markersAt(boardSource.getState(), name))
          if ((QUEST_TOKENS.includes(m) || m.startsWith('dungeon-')) && !stays(m, name))
            boardSource.setSpaceMarker(name, m, false);
    },
    monumentsFromCompanion(states) {
      const { boardSource, session } = get();
      if (!boardSource || !session.config.monuments) return;
      const told = { ...session.progress.monuments };
      for (const { id, location } of session.config.monuments) {
        const state = states[id];
        // Only what changed: one the players since lost here isn't put back by hearing "built" again.
        if (state === (told[id] ?? 0) || (state !== 1 && state !== 2)) continue;
        if (foundationAt(boardSource.getState(), location) === id) {
          boardSource.setSpaceMarker(location, foundationId(id), false);
          get().setOfferings(id, 0);
        }
        // Even if its foundation was taken off here by mistake.
        if (state === 1 || !told[id]) boardSource.setMonument(location, id);
        const at = builtAt(boardSource.getState(), id);
        if (state === 2 && at) boardSource.destroyBuilding(at);
        told[id] = state;
      }
      if (session.config.monuments.some(({ id }) => told[id] !== session.progress.monuments?.[id]))
        set({
          session: withProgress(get().session, { ...get().session.progress, monuments: told }),
        });
    },
    dropsAllowed: false,
    battling: false,
    ended: null,

    addFoe(foe, location) {
      const { boardState, boardSource } = get();
      const level = FOE_BY_ID[foe]?.level;
      if (!boardState || !level) return;
      const id = nextFoeId(boardState.tokens, foe);
      boardSource?.placeFoe(id, foe, location, statusForLevel(boardState, level));
    },
    placeFoe: (foeId, foe, location, status) =>
      get().boardSource?.placeFoe(foeId, foe, location, status),
    removeFoe: (foeId) => get().boardSource?.removeFoe(foeId),
    setFoeStatus: (foeId, status) => get().boardSource?.setFoeStatus(foeId, status),
    setLevelStatus: (level, status) => {
      const board = get().boardState;
      const source = get().boardSource;
      if (!board || !source) return;
      const tokens = { ...board.tokens };
      for (const [id, token] of Object.entries(tokens)) {
        if (token.typeId === 'foe' && FOE_BY_ID[token.art ?? '']?.level === level) {
          tokens[id] = { ...token, data: { ...token.data, status } };
        }
      }
      const levelStatus = {
        ...(board.meta?.levelStatus as Partial<Record<FoeLevel, FoeStatus>> | undefined),
        [level]: status,
      };
      source.load({ ...board, tokens, meta: { ...board.meta, levelStatus } });
    },
    placeHero: (heroId, location) => {
      const owner = get().session.config.heroes.find((h) => h.heroId === heroId)?.homeKingdom;
      get().boardSource?.placeHero(heroId, location, owner);
    },
    removeHero: (heroId) => get().boardSource?.removeHero(heroId),
    setAdversary: (id, location) => get().boardSource?.setAdversary(id, location),
    clearAdversary: () => get().boardSource?.clearAdversary(),
    moveToken: (id, location) => get().boardSource?.moveToken(id, location),
    addSkull(location, n = 1, kind) {
      const source = get().boardSource;
      if (!source) return;
      if (kind || !source.getState().meta?.powerInGame) return source.addSkull(location, n, kind);
      const dropped = towerSource.getSkullDropCount();
      for (let i = 0; i < n; i++)
        source.addSkull(location, 1, drawSkull(source.getState(), dropped));
    },
    removeSkull: (location, n, kind) => get().boardSource?.removeSkull(location, n, kind),
    destroyBuilding: (location) => get().boardSource?.destroyBuilding(location),
    restoreBuilding(location) {
      get().boardSource?.restoreBuilding(location);
      forgetFallen(location);
    },
    setMonument: (location, monument) => get().boardSource?.setMonument(location, monument),
    moveColossus(from, to) {
      get().boardSource?.moveColossus(from, to);
      forgetFallen(to);
    },
    setOfferings(monument, n) {
      const source = get().boardSource;
      if (!source) return;
      const board = source.getState();
      const offerings = {
        ...(board.meta?.offerings as Record<string, number> | undefined),
        [monument]: Math.min(OFFERINGS, Math.max(0, n)),
      };
      source.load({ ...board, meta: { ...board.meta, offerings } });
    },
    setSpaceMarker: (location, marker, on) =>
      get().boardSource?.setSpaceMarker(location, marker, on),

    captureSession() {
      const { session, boardSource, skullPoses } = get();
      if (!boardSource) throw new Error('Board not ready — cannot capture session yet.');
      return captureSession(session, towerSource, boardSource, skullPoses);
    },

    newGame(config, name) {
      openHere(createNewGameSession(config, name));
    },

    resetSession() {
      const { session } = get();
      const fresh = createNewGameSession(session.config, session.meta.name);
      // Keep the session's identity; only the play state is wiped.
      fresh.meta.id = session.meta.id;
      fresh.meta.createdAt = session.meta.createdAt;
      openHere(fresh);
    },

    advanceTurn() {
      const { session } = get();
      set({
        session: withProgress(
          session,
          passTurn(session, nextTurn(session.progress, session.config.playerCount)),
        ),
      });
    },
    retreatTurn() {
      const { session } = get();
      set({
        session: withProgress(
          session,
          passTurn(session, previousTurn(session.progress, session.config.playerCount)),
        ),
      });
    },
    goToMonth(month) {
      const { session } = get();
      set({ session: withProgress(session, setMonthOnProgress(session.progress, month)) });
    },
    dismissReminder(id) {
      const { session } = get();
      const dismissed = session.progress.dismissedReminders ?? [];
      if (dismissed.includes(id)) return;
      set({
        session: withProgress(session, {
          ...session.progress,
          dismissedReminders: [...dismissed, id],
        }),
      });
    },

    updatePlayerBoard(heroId, fn) {
      const { session } = get();
      const playerBoards = session.playerBoards.map((pb) => (pb.heroId === heroId ? fn(pb) : pb));
      set({
        session: {
          ...session,
          playerBoards,
          meta: { ...session.meta, updatedAt: new Date().toISOString() },
        },
      });
    },

    spendOffer(heroId, offer) {
      const { used } = get();
      // Before the card goes: whatever counted it then still counts.
      companionLink?.extra(offer.gives, offer.instead);
      set({ used: { ...used, [offer.name]: (used[offer.name] ?? 0) + 1 } });
      get().updateCards((s) => paid(s, heroId, offer));
    },

    updateCards(fn) {
      const session = fn(get().session);
      set({
        session: { ...session, meta: { ...session.meta, updatedAt: new Date().toISOString() } },
      });
    },

    saveSession() {
      saveToLocalStorage(get().captureSession());
    },

    loadSession() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw == null) return false;
      let loaded: GameSession;
      try {
        loaded = deserializeSession(raw);
      } catch (err) {
        // Refuse, don't migrate: an older save (most often GAME_SESSION_SCHEMA_VERSION) can't be
        // read by this build. Surface the raw bytes via staleSession so the dialog can offer a
        // download before the user's only remaining option is to discard it.
        if (err instanceof GameSessionLoadError) {
          set({ staleSession: { raw, error: err } });
          return false;
        }
        throw err;
      }
      openHere(loaded);
      return true;
    },

    exportSession() {
      downloadSession(get().captureSession());
    },

    copySession() {
      return copySessionToClipboard(get().captureSession());
    },

    importSessionText(text) {
      openHere(parseSessionText(text));
    },
  };
});

// Project tower changes into primitive snapshots after the store exists.
towerSource.subscribe((state) => {
  useGameStore.setState({
    skullDropCount: towerSource.getSkullDropCount(),
    brokenSeals: towerSource.getBrokenSeals(),
    drumPositions: [state.drum[0].position, state.drum[1].position, state.drum[2].position],
  });
});

towerSource.onStatus((relayStatus) => useGameStore.setState({ relayStatus }));

/**
 * Debounce-persist the game to localStorage on every change, so a refresh resumes where
 * the player left off (PRD-04 FR-04.7). Not started automatically on import — `main.tsx`
 * calls this once at boot — so importing the store in a test never spins up a background
 * timer that writes to localStorage.
 */
export function startAutosave(delayMs = 750): Unsubscribe {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    const s = useGameStore.getState();
    // No board yet → captureSession throws. A stale save on disk must never be
    // clobbered — the dialog needs those exact bytes to offer a download.
    if (!s.boardSource || s.staleSession) return;
    try {
      saveToLocalStorage(s.captureSession());
    } catch (err) {
      // Quota exceeded / private browsing — manual Save still surfaces a failure to the user.
      console.warn('Autosave failed:', err);
    }
  };
  const flush = () => {
    clearTimeout(timer);
    save();
  };
  const unsub = useGameStore.subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(save, delayMs);
  });
  // A refresh inside the debounce window would otherwise lose the most recent action.
  window.addEventListener('pagehide', flush);
  return () => {
    unsub();
    window.removeEventListener('pagehide', flush);
    clearTimeout(timer);
  };
}
