/** The log of a game on a real board: what gets a line, whose it is, and what doesn't. */
import { BoardStateController } from 'ultimatedarktowerboard';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { changes, watchGame } from '@/gameLog';
import { by, clearLog, exportText, readLog, stale, thisGame, type Entry } from '@/log';
import { finds, logWords, SHOWS } from '@/logWords';
import { createDefaultConfig } from '@/session';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import { useGameStore } from '@/state/gameStore';

const store = () => useGameStore.getState();
const mount = () =>
  store().registerBoard(
    new ManualBoardSource(new BoardStateController()),
    { set: vi.fn(), get: () => null, subscribe: () => () => {} } as never,
    {} as never,
  );
const config = {
  ...createDefaultConfig(),
  heroes: [{ heroId: 'spymaster', homeKingdom: 'east' as const }],
  mainGoal: 'typed goal',
};
/** How many lines there were when last asked. */
let seen = 0;
/** What was logged since, without the saves. */
async function told(): Promise<Entry[]> {
  await Promise.resolve();
  const all = (await readLog()).slice(seen);
  seen += all.length;
  return all.filter((e) => e.kind !== 'save');
}
const words = async () => (await told()).map(logWords);

let stop = () => {};
beforeEach(async () => {
  seen = (await readLog()).length;
  // No database here: the lines stay in memory, and it says so once.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  store().unregisterBoard();
  mount();
});
afterEach(async () => {
  stop();
  await clearLog();
});

async function play() {
  stop = watchGame(false);
  store().newGame(config, 'typed name');
  await told();
}

it('gives a change one line, and a board that’s rebuilt none', async () => {
  await play();
  store().placeHero('spymaster', 'Dayside');
  store().updatePlayerBoard('spymaster', (pb) => ({ ...pb, warriors: pb.warriors + 3 }));
  expect(await words()).toEqual([
    expect.stringMatching(/^Spymaster moved from .+ to Dayside$/),
    expect.stringMatching(/^Spymaster, warriors: \d+, now \d+$/),
  ]);
  store().unregisterBoard();
  mount();
  store().towerSource.load(store().towerSource.getState(), store().brokenSeals);
  expect(await words()).toEqual([]);
  store().breakSeal({ level: 'top', side: 'north' });
  store().rotateDrum(1, 2);
  store().advanceTurn();
  expect(await words()).toEqual([
    'The top north seal opened',
    'The middle drum turned to the south',
    'Spymaster is up',
    'Month 1, turn 2 began',
  ]);
});

it('opens a game with one line, even before its board, and a save without what was typed', async () => {
  store().unregisterBoard();
  stop = watchGame(false);
  store().newGame({ ...config, seed: 'ABCD' }, 'typed name');
  await Promise.resolve();
  mount();
  await Promise.resolve();
  const all = (await readLog()).slice(seen);
  expect(all.map((e) => e.what)).toEqual(['game opened', 'save']);
  expect(all[0]).toMatchObject({ turn: '1.1', data: { seed: 'ABCD', by: 'player' } });
  expect(exportText(all)).not.toContain('typed');
});

it('tells a companion’s changes from the player’s, and the table’s own', async () => {
  stop = watchGame(true);
  const companion = (fn: () => void) => by('companion', fn);
  companion(() => store().openFromCompanion(null));
  await Promise.resolve();
  companion(() =>
    store().setupFromCompanion({
      seed: 'ABCD',
      players: 1,
      adversary: 'ashstrider',
      foes: ['oreks'],
    }),
  );
  expect(await words()).toEqual(['The companion app: opened a game, seed ABCD']);
  companion(() => store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Bone Hills' }));
  companion(() => store().statusFromCompanion({ oreks: 4 }));
  store().collectSkulls(1, { plain: ['south'] });
  store().addSkull('Dayside');
  expect(await words()).toEqual([
    'The companion app: Oreks placed at Bone Hills',
    'The companion app: status of level 2: none, now lethal',
    'The table: skulls waiting to be placed: 0, now 1',
    'Skulls at Dayside: 0, now 1',
  ]);
  // One the companion kept can lack a seed for good: its first change opens it.
  companion(() => store().openFromCompanion(null));
  expect(await words()).toEqual([]);
  store().addSkull('Dayside');
  expect(await words()).toEqual([
    'The companion app: opened a game',
    'Skulls at Dayside: 0, now 1',
  ]);
});

it('gives each kind of skull drop its own line', async () => {
  await play();
  store().dropSkull();
  store().dropExtraSkull();
  store().dropDoomSkull();
  expect(await words()).toEqual([
    'Dropped a skull to end the turn',
    'Dropped a skull for a card or event',
    'Dropped a doom skull',
  ]);
});

it('follows the adversary onto the board, and says when another takes its place', async () => {
  await play();
  store().clearAdversary();
  await told();
  store().setAdversary('ashstrider', 'Bone Hills');
  store().setAdversary('bane-of-omens', 'Bone Hills');
  expect(await words()).toEqual([
    'Ashstrider placed at Bone Hills',
    'Ashstrider taken off Bone Hills',
    'Bane of Omens placed at Bone Hills',
  ]);
});

it('knows whose the lines are after a Clear', async () => {
  await play();
  store().advanceTurn();
  await clearLog();
  const all = await readLog();
  expect(all.map((e) => e.what)).toEqual(['game opened']);
  store().advanceTurn();
  const next = { ...all[0], sitting: 'next' };
  expect(thisGame([...(await readLog()), next]).map(({ what }) => what)).toContain('turn');
});

it('doesn’t stop a move when it fails', async () => {
  await play();
  const said = vi.spyOn(console, 'error').mockImplementation(() => {});
  const capture = vi.fn(() => {
    throw new Error('broken');
  });
  const { captureSession } = store();
  useGameStore.setState({ captureSession: capture });
  store().advanceTurn();
  expect(store().session.progress.turn).toBe(2);
  expect(capture).toHaveBeenCalled();
  expect(said).toHaveBeenCalledOnce();
  useGameStore.setState({ captureSession });
});

it('never shows a face-down card', async () => {
  await play();
  const before = {
    board: store().boardState!,
    session: store().session,
    seals: [],
    drums: [0, 0, 0],
  };
  const { potions } = before.session.decks;
  const session = {
    ...before.session,
    decks: {
      ...before.session.decks,
      potions: { ...potions, draw: [...potions.draw.slice(1)].reverse() },
    },
  };
  expect(changes(before, { ...before, session }).map((l) => l.data)).toEqual([
    { in: 'cardsLeft', key: 'potions', from: potions.draw.length, to: potions.draw.length - 1 },
  ]);
});

it('knows a game by its id, and lets old games’ saves go first', () => {
  const line = (what: string, sitting: string, id?: string) =>
    ({ what, sitting, kind: what === 'save' ? 'save' : 'event', data: { id } }) as never as Entry;
  const [a, b] = ['a', 'b'].map((id) => [
    line('ready', id),
    line('game opened', id, id),
    line('save', id),
  ]);
  const again = [line('ready', 'c'), line('game opened', 'c', 'a'), line('undo', 'c')];
  expect(thisGame([...a, ...b, ...again])).toEqual([...a, ...again]);
  const more = ['d', 'e'].flatMap((id) => [line('game opened', id, id), line('save', id)]);
  // Of a, b, d and e, the last three are b's, d's and e's.
  expect(stale([...a, ...b, ...more])).toEqual([2]);
});

it('keeps what was logged before a slow database opened', async () => {
  vi.resetModules();
  vi.useFakeTimers();
  const kept: unknown[] = [];
  const answers = (result?: unknown) => {
    const r = { result } as { result: unknown; onsuccess?: () => void };
    queueMicrotask(() => r.onsuccess?.());
    return r;
  };
  const transaction = () => {
    const t: { oncomplete?: () => void; objectStore: () => object } = {
      objectStore: () => ({ add: (e: unknown) => kept.push(e), getAll: () => answers([...kept]) }),
    };
    queueMicrotask(() => t.oncomplete?.());
    return t;
  };
  const r: { result: object; onsuccess?: () => void } = { result: { transaction } };
  const open = vi.fn((_name: string) => r);
  vi.stubGlobal('indexedDB', { open });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { log, readLog } = await import('@/log');
  log('move', 'early');
  await vi.advanceTimersByTimeAsync(2500);
  expect(kept).toEqual([]);
  expect(open.mock.calls[0][0]).toBe('rtdt-log-table'); // a companion app's is rtdt-log
  r.onsuccess!();
  await vi.advanceTimersByTimeAsync(1);
  expect(kept).toMatchObject([{ what: 'early' }]);
  log('move', 'later');
  expect((await readLog()).map((e) => e.what)).toEqual(['early', 'later']);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('shows only whose lines are asked for, and finds text in any case', () => {
  const line = (kind: string, by?: string) => ({ kind, what: 'x', data: { by } }) as never as Entry;
  const all = [
    line('move'),
    line('move', 'companion'),
    line('ignored'),
    line('link'),
    line('save'),
  ];
  const at = (show: string) => all.flatMap((e, i) => (SHOWS[show](e) ? [i] : []));
  expect(at('The game')).toEqual([0, 1, 2]);
  expect(at('By players')).toEqual([0]);
  expect(at('By the companion app')).toEqual([1]);
  expect(at('Everything')).toEqual([0, 1, 2, 3]);
  expect(finds('A skull wasn’t dropped', " WASN'T ")).toBe(true);
  expect(finds('A skull wasn’t dropped', 'battle')).toBe(false);
});

it('gives a fault that repeats one line, and stops at a thousand', async () => {
  vi.resetModules();
  vi.stubGlobal('window', { addEventListener: () => {} });
  const { warn, error } = console;
  const { catchErrors, log, readLog } = await import('@/log');
  catchErrors();
  for (let i = 0; i < 50; i++) console.warn('again');
  log('move', 'fight');
  console.warn('again');
  expect((await readLog()).map((e) => e.what)).toEqual(['console warn', 'fight', 'console warn']);
  for (let i = 0; i < 1500; i++) console.warn(i);
  expect(await readLog()).toHaveLength(1001);
  Object.assign(console, { warn, error });
  vi.unstubAllGlobals();
});
