/**
 * The log of what was done and what happened, for reading back and for finding faults. It stays on this device until
 * it's exported. It knows nothing about the game or the store: `gameLog.ts` watches those.
 */

import { download } from '@/session/storage';

export type Kind = 'move' | 'event' | 'ignored' | 'save' | 'tower' | 'link' | 'error';

export interface Entry {
  /** Date.now(). */
  at: number;
  /** One per page load. */
  sitting: string;
  /** A companion app's name for a linked game, which its own log can have too; else null. */
  game: string | null;
  /** "month.turn", or null outside a game. */
  turn: string | null;
  kind: Kind;
  what: string;
  data?: Record<string, unknown>;
}

/** Put in by vite.config.ts: `APP_VERSION` never changes. */
declare const __COMMIT__: string;

/** Who made a change. `table`: this page itself, as when it collects fallen skulls. `app`: the official one. */
export type By = 'player' | 'companion' | 'table' | 'app';
let who: By | null = null;
/** Marks what `fn` changes as made by `w`. Only what it does at once, so not after an `await`. */
export function by<T>(w: By, fn: () => T): T {
  const before = who;
  who = w;
  try {
    return fn();
  } finally {
    who = before;
  }
}
/** Null when nobody said, which is mostly the player. */
export const actor = () => who;

const MAX = 20_000;
/** Full saves are kept for this many games. */
const SAVES = 3;
/** The line that begins a game, or goes on with one. Its `id` is the session's. */
export const OPENED = 'game opened';
/** The console's own, from before catchErrors wraps it: a fault in the log must not be logged, or it never ends. */
const warn = console.warn.bind(console);
const sitting = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
let where: () => Pick<Entry, 'game' | 'turn'> = () => ({ game: null, turn: null });
/** How to tell where the game is. */
export const logFrom = (f: typeof where) => void (where = f);

/** Lines for the database once it opens, and lines it refused, which last until the page closes. */
let waiting: Entry[] = [];
let loose: Entry[] = [];
const capped = (entries: Entry[]) => (entries.length > MAX ? entries.slice(-MAX / 2) : entries);
let warned = false;
function unsaved(error: unknown) {
  if (!warned) warn('The log could not be saved', error);
  warned = true;
}

/**
 * A database of its own, as a full `localStorage` would cost the player their saved game. A companion app's is
 * `rtdt-log`, and on a computer it can have this page's address.
 */
let open: Promise<IDBDatabase> | undefined;
const db = () =>
  (open ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('no IndexedDB'));
    // A stuck database never answers. The lines then stay in memory.
    setTimeout(() => reject(new Error('timed out')), 2000);
    const r = indexedDB.open('rtdt-log-table', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('entries', { autoIncrement: true });
    r.onsuccess = () => {
      resolve(r.result);
      // Perhaps after the time was up: what waited goes in now.
      open = Promise.resolve(r.result);
      writing = flush();
    };
    r.onerror = () => reject(r.error);
  }));
const done = (t: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onabort = () => reject(t.error);
  });
const answer = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

/** The last write, so that reading waits for it. */
let writing: Promise<unknown> = Promise.resolve();
/** Puts the waiting lines in the database. One that wouldn't open is tried again at the next line. */
const flush = () =>
  db().then(
    async (d) => {
      let batch: Entry[] = [];
      try {
        const t = d.transaction('entries', 'readwrite');
        [batch, waiting] = [waiting, []];
        for (const entry of batch) t.objectStore('entries').add(entry);
        await done(t);
      } catch (e) {
        loose = capped([...loose, ...batch]);
        open = undefined; // it may have been closed
        unsaved(e);
      }
    },
    (e) => {
      open = undefined;
      unsaved(e);
    },
  );

const MAX_FAULTS = 1000;
let faults = 0;
/** The fault on the last line, if it is one. */
let lastFault = '';

/** Adds a line. Never throws: a move goes on whatever becomes of its line. `turn`: if it isn't the game's by now. */
export function log(kind: Kind, what: string, data?: Record<string, unknown>, turn?: string) {
  try {
    const entry: Entry = { at: Date.now(), sitting, ...where(), ...(turn && { turn }), kind, what };
    // As it is now: what it's made from may change before it's written.
    if (data) entry.data = JSON.parse(JSON.stringify(data));
    lastFault = '';
    waiting = capped([...waiting, entry]);
    writing = flush();
  } catch (e) {
    warn('The log missed a line', e);
  }
}

/** Every line kept, oldest first. */
export async function readLog(): Promise<Entry[]> {
  await writing;
  const kept = await db()
    .then((d) =>
      answer(d.transaction('entries').objectStore('entries').getAll() as IDBRequest<Entry[]>),
    )
    .catch(() => []);
  return [...kept, ...loose, ...waiting].sort((a, b) => a.at - b.at);
}

/** All but the line that says which game is being played, or those to come would be nobody's. */
export async function clearLog() {
  const current = (await readLog())
    .filter((e) => e.sitting === sitting && e.what === OPENED)
    .at(-1);
  loose = [];
  waiting = current ? [current] : [];
  await db()
    .then((d) => {
      const t = d.transaction('entries', 'readwrite');
      t.objectStore('entries').clear();
      return done(t);
    })
    .catch(() => {});
  await (writing = flush());
}

/** At the start: lets go of the oldest lines, and of old games' saves. */
export async function trimLog() {
  try {
    const d = await db();
    const t = d.transaction('entries', 'readwrite');
    const s = t.objectStore('entries');
    const [keys, entries] = await Promise.all([
      answer(s.getAllKeys()),
      answer(s.getAll() as IDBRequest<Entry[]>),
    ]);
    for (const i of stale(entries)) s.delete(keys[i]!);
    await done(t);
  } catch (e) {
    if (!warned) warn('The log could not be trimmed', e);
    warned = true;
  }
}
/** Which entries to let go of. */
export function stale(entries: Entry[], max = MAX) {
  const games = gamesOf(entries);
  const recent = [...new Set([...games].reverse())].filter(Boolean).slice(0, SAVES);
  return entries.flatMap((e, i) =>
    i < entries.length - max || (e.kind === 'save' && !recent.includes(games[i])) ? [i] : [],
  );
}

/** Which game each line belongs to: the last one opened, or for the first lines of a page, the next. */
function gamesOf(entries: Entry[]): (string | null)[] {
  const last = new Map<string, string>();
  const ids = entries.map((e) => {
    if (e.what === OPENED) last.set(e.sitting, String(e.data?.id));
    return last.get(e.sitting) ?? null;
  });
  const first = new Map<string, string | null>();
  entries.forEach((e, i) => ids[i] && !first.has(e.sitting) && first.set(e.sitting, ids[i]));
  return ids.map((id, i) => id ?? first.get(entries[i].sitting) ?? null);
}

/** The lines of the game that was last opened, however often. */
export const thisGame = (entries: Entry[]) => {
  const games = gamesOf(entries);
  const id = games.filter(Boolean).at(-1);
  return id ? entries.filter((_, i) => games[i] === id) : entries;
};

/** The export's text, and as a file: zipped it's far smaller, as each save is nearly the one before. */
export const exportText = (entries: Entry[]) =>
  JSON.stringify(
    {
      app: 'ultimatedarktowerdigital',
      commit: __COMMIT__,
      exported: new Date().toISOString(),
      browser: navigator.userAgent,
      entries,
    },
    null,
    1,
  );
export async function exportLog(entries: Entry[]): Promise<void> {
  const zip = new Blob([exportText(entries)]).stream().pipeThrough(new CompressionStream('gzip'));
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
  download(await new Response(zip).blob(), `rtdt-log-table-${stamp}.json.gz`);
}

const words = (x: unknown) => {
  if (x instanceof Error) return x.stack ?? String(x);
  if (typeof x === 'string') return x;
  try {
    return JSON.stringify(x) ?? String(x);
  } catch {
    return String(x);
  }
};
/** One that comes back on every frame would push the game out of the log: it gets one line until something else is
 * logged, and a page's faults stop at MAX_FAULTS. */
const fault = (what: string, ...said: unknown[]) => {
  const text = said.map(words).join(' ').slice(0, 2000);
  if (lastFault === what + text || ++faults > MAX_FAULTS) return;
  log('error', what, { text });
  lastFault = what + text;
};

/** Errors nobody caught, and what this page and its libraries say on the console, which still says it. */
export function catchErrors() {
  window.addEventListener('error', (e) => fault('error', e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => fault('rejection', e.reason));
  for (const level of ['warn', 'error'] as const) {
    const say = console[level].bind(console);
    console[level] = (...said: unknown[]) => {
      fault(`console ${level}`, ...said);
      say(...said);
    };
  }
}
