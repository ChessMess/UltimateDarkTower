/**
 * Logs every change to the game by comparing the store with how it last was. The actions' names wouldn't do:
 * `updatePlayerBoard` and `updateCards` are handed functions, which don't say what they do.
 */
import { actor, log, logFrom, OPENED, type By } from '@/log';
import type { GameSession, PlayerBoard } from '@/session';
import type { SealRef } from '@/sources/types';
import { companionLink, useGameStore } from '@/state/gameStore';
import type { BoardState, PlacedToken } from 'ultimatedarktowerboard';

export interface Snapshot {
  board: BoardState;
  session: GameSession;
  seals: SealRef[];
  drums: readonly number[];
}
export interface Line {
  what: string;
  data: Record<string, unknown>;
  /** The tower's part, which an app may have set. */
  tower?: true;
}

/** What of `board.meta` is worth a line. The rest is counted from other lines, or says where skulls lie. */
const META = [
  'skullsPending',
  'doomPending',
  'powerPending',
  'levelStatus',
  'offerings',
  'supplyOffset',
  'powerInGame',
];

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** What one hero has, but for the notes that players write on their virtues. */
function heroFacts({ heroId: _, homeKingdom: _home, virtues, ...rest }: PlayerBoard) {
  const tiles = [...virtues.hero, virtues.kingdom].map(({ id, active, gone, from }) => [
    id,
    gone ? 'gone' : `${active ? 'on' : 'off'}${from ? ` (${from.heroId} ${from.tile + 1})` : ''}`,
  ]);
  return { ...rest, virtue: Object.fromEntries(tiles) as Record<string, string> };
}
/** The rest of the game. Of the decks only how many cards are left: their order gives the next ones away. */
function gameFacts({ session, board }: Snapshot): Record<string, unknown> {
  const { progress, decks, guilds } = session;
  return {
    ...Object.fromEntries(META.map((key) => [key, board.meta?.[key]])),
    activeHeroId: progress.activeHeroId,
    monuments: progress.monuments,
    gearGone: progress.gearGone ?? [],
    cardsLeft: Object.fromEntries(Object.entries(decks).map(([k, d]) => [k, d.draw.length])),
    market: decks.treasures.market,
    influence: guilds?.influence,
    guilds:
      guilds && Object.fromEntries(Object.entries(guilds.seats).map(([k, v]) => [k, { ...v }])),
  };
}

/** One line for each fact that differs: lists by what came and went, records by each key. */
function facts(a: Record<string, unknown>, b: Record<string, unknown>, more: object = {}): Line[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key): Line[] => {
    const [from, to] = [a[key], b[key]];
    if (same(from, to)) return [];
    if (Array.isArray(from) && Array.isArray(to)) {
      const lost = from.slice();
      const gained = to.filter((x) => {
        const at = lost.indexOf(x);
        if (at >= 0) lost.splice(at, 1);
        return at < 0;
      });
      return gained.length || lost.length
        ? [{ what: 'cards', data: { ...more, key, gained, lost } }]
        : [];
    }
    if (isRecord(from) || isRecord(to))
      return facts(isRecord(from) ? from : {}, isRecord(to) ? to : {}, { ...more, in: key });
    return [{ what: 'set', data: { ...more, key, from, to } }];
  });
}

const extras = (t: PlacedToken): Record<string, unknown> => ({ n: t.n, ...t.data });
const piece = (t: PlacedToken) => ({ id: t.id, piece: t.typeId, art: t.art, at: t.location });

function pieces(a: BoardState, b: BoardState): Line[] {
  // A status goes for every foe of its level, and has a line of its own.
  const levels = !same(a.meta?.levelStatus, b.meta?.levelStatus);
  return [...new Set([...Object.keys(a.tokens), ...Object.keys(b.tokens)])].flatMap(
    (id): Line[] => {
      // An adversary is chosen before it has a space.
      const [from, to] = [a, b].map((s) => (s.tokens[id]?.location ? s.tokens[id] : undefined));
      if (from === to) return [];
      if (!from)
        return to ? [{ what: 'placed', data: { ...piece(to), ...(to.n && { n: to.n }) } }] : [];
      if (!to) return [{ what: 'removed', data: piece(from) }];
      // Another adversary takes the last one's place, under the same id.
      if (to.typeId === 'adversary' && from.art !== to.art)
        return [
          { what: 'removed', data: piece(from) },
          { what: 'placed', data: piece(to) },
        ];
      const moved: Line[] =
        from.location === to.location
          ? []
          : [{ what: 'moved', data: { ...piece(to), from: from.location } }];
      const changed = facts(extras(from), extras(to), piece(to)).filter(
        (l) => !(levels && to.typeId === 'foe' && l.data.key === 'status'),
      );
      return [...moved, ...changed];
    },
  );
}

/** What changed between the two, a line each. */
export function changes(a: Snapshot, b: Snapshot): Line[] {
  const lines = a.board === b.board ? [] : pieces(a.board, b.board);
  const heroes = (s: Snapshot) => new Map(s.session.playerBoards.map((pb) => [pb.heroId, pb]));
  const [was, now] = [heroes(a), heroes(b)];
  for (const [hero, pb] of now) {
    const before = was.get(hero);
    if (!before) lines.push({ what: 'hero joined', data: { hero, kingdom: pb.homeKingdom } });
    else if (before !== pb) lines.push(...facts(heroFacts(before), heroFacts(pb), { hero }));
  }
  for (const hero of was.keys())
    if (!now.has(hero)) lines.push({ what: 'hero left', data: { hero } });
  lines.push(...facts(gameFacts(a), gameFacts(b)));
  const sealed = (l: SealRef[], s: SealRef) =>
    l.some((x) => x.level === s.level && x.side === s.side);
  const seal = (what: string, s: SealRef): Line => ({
    what,
    data: { level: s.level, side: s.side },
    tower: true,
  });
  lines.push(...b.seals.filter((s) => !sealed(a.seals, s)).map((s) => seal('seal opened', s)));
  lines.push(...a.seals.filter((s) => !sealed(b.seals, s)).map((s) => seal('seal closed', s)));
  b.drums.forEach((to, drum) => {
    if (a.drums[drum] !== to)
      lines.push({ what: 'drum', data: { drum, from: a.drums[drum], to }, tower: true });
  });
  return lines;
}

/** The game as it stands, without what players typed. */
function logSave(): void {
  const save = structuredClone(useGameStore.getState().captureSession());
  delete save.meta.name;
  delete save.progress.notes;
  save.config.mainGoal = '';
  for (const { virtues } of save.playerBoards)
    for (const tile of [...virtues.hero, virtues.kingdom]) delete tile.label;
  log('save', 'save', { save });
}

function logOpened(session: GameSession, who: By | null): void {
  const { seed, difficulty, adversary, foes, heroes, expansions } = session.config;
  const game = {
    seed,
    difficulty,
    adversary,
    foes,
    heroes: heroes.map((h) => h.heroId),
    expansions,
  };
  log('event', OPENED, { id: session.meta.id, ...game, by: who ?? 'player' });
  logSave();
}

/** Starts watching. `linked`: a companion app keeps the game. Returns how to stop. */
export function watchGame(linked = companionLink !== null): () => void {
  type State = ReturnType<typeof useGameStore.getState>;
  const store = useGameStore.getState;
  /** As last logged. */
  let last: Snapshot | null = null;
  /** Who opened the game that isn't logged yet; `undefined` when it is. A page starts with one, unless it's linked. */
  let opening: By | null | undefined = linked ? undefined : null;
  /** The board is missing, or still being filled: it's rebuilt at times, and a game's pieces come after the game. */
  let unsettled = true;
  let waiting = false;
  /** A linked page has no game until the companion opens one. */
  let known = !linked;
  let { gamesOpened, ended, companionStatus, relayStatus } = store();

  logFrom(() => {
    const { month, turn } = store().session.progress;
    return { game: companionLink?.name ?? null, turn: last && known ? `${month}.${turn}` : null };
  });

  const ready = (s: State) => !!s.boardSource && !!s.boardState && !s.pendingBoardState;
  const snapshot = (s: State): Snapshot => ({
    board: s.boardState!,
    session: s.session,
    seals: s.brokenSeals,
    drums: s.drumPositions,
  });

  const compare = (s: State, who: By | null) => {
    const before = last;
    const now = snapshot(s);
    if (
      before &&
      before.board === now.board &&
      before.session === now.session &&
      before.seals === now.seals &&
      before.drums === now.drums
    )
      return;
    last = now;
    if (!before) return;
    const lines = changes(before, now);
    const { month, turn } = now.session.progress;
    const passed = month !== before.session.progress.month || turn !== before.session.progress.turn;
    if (opening !== undefined) {
      // Held until now (below). Its tower is only being set.
      if (!passed && lines.every((l) => l.tower)) return;
      logOpened(before.session, opening);
      opening = undefined;
    }
    for (const { what, data, tower } of lines) {
      // With the official app connected, the tower is its own, but for the seals that the player opens.
      const app = tower && relayStatus.state === 'connected' ? 'app' : 'player';
      log('move', what, { ...data, by: who ?? app });
    }
    if (!passed) return;
    log('event', 'turn', { month, turn, by: who ?? 'player' });
    logSave();
  };

  /** A fault in the watching stays here: it runs inside the store's own updates, and would stop a move. */
  const safely = (f: () => void) => () => {
    try {
      f();
    } catch (err) {
      console.error('The log missed a change', err);
    }
  };

  const settle = safely(() => {
    waiting = false;
    const s = store();
    if (!unsettled || !ready(s)) return;
    unsettled = false;
    if (opening === undefined) return compare(s, null);
    last = snapshot(s);
    // A companion's new game opens twice: bare, and then set up, with a seed. Only the second is worth a line. But one
    // it kept can lack a seed for good, so the first change to it will do too.
    if (linked && !s.session.config.seed) return;
    logOpened(s.session, opening);
    opening = undefined;
  });

  const look = safely(() => {
    const s = store();
    if (s.companionStatus !== companionStatus) {
      companionStatus = s.companionStatus;
      log('link', `companion ${companionStatus}`);
    }
    if (s.relayStatus !== relayStatus) {
      relayStatus = s.relayStatus;
      log('link', `relay ${relayStatus.state}`, { detail: relayStatus.detail });
    }
    if (s.gamesOpened !== gamesOpened) {
      gamesOpened = s.gamesOpened;
      opening = actor();
      known = true;
      unsettled = true;
    }
    if (!ready(s)) unsettled = true;
    if (!unsettled) compare(s, actor());
    // A game is put in place piece by piece, but at once: afterwards it's whole.
    else if (!waiting) {
      waiting = true;
      queueMicrotask(settle);
    }
    if (s.ended !== ended) {
      ended = s.ended;
      if (ended) log('event', ended, { by: actor() ?? 'player' });
    }
  });
  look();
  return useGameStore.subscribe(look);
}
