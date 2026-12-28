/**
 * Whole games for every adversary in every expansion, the same way each time: a companion app's messages (made up
 * here), and players who cleanse, move and place skulls by chance from a fixed start. After each step the board must
 * match books kept here, not worked out from the store.
 */
import { neighborsOf } from 'ultimatedarktowerdata';
import {
  adversaryOf,
  BoardStateController,
  buildingAt,
  foesOf,
  markersAt,
  monumentAt,
} from 'ultimatedarktowerboard';
import { beforeAll, expect, it, vi } from 'vitest';
import { foundationId, takesSkulls } from '@/lib/monuments';
import { ADVERSARY_ROSTER, BOARD_LOCATIONS, FOE_BY_ID, MONUMENT_CARDS } from '@/lib/udtData';
import {
  createDefaultConfig,
  heroesIn,
  pendingOf,
  POWER_SKULLS,
  serializeSession,
  skullBag,
  skullsLeft,
  specialInTower,
  sumPower,
} from '@/session';
import { ManualBoardSource, skullsOf } from '@/sources/ManualBoardSource';
import { useGameStore } from './gameStore';

const store = () => useGameStore.getState();
const board = () => store().boardSource!.getState();
const KINDS = ['plain', 'doom', ...POWER_SKULLS] as const;
type Kind = (typeof KINDS)[number];
type Tally = Record<Kind, number>;
const none = (): Tally => ({ plain: 0, doom: 0, blight: 0, omen: 0, fire: 0, frost: 0 });
const sum = (t: Tally) => KINDS.reduce((n, k) => n + t[k], 0);
const SIDES = ['north', 'east', 'south', 'west'] as const;
const PLACES = BOARD_LOCATIONS.map((l) => l.name);
const BUILDINGS = BOARD_LOCATIONS.filter((l) => l.building).map((l) => l.name);
const kingdomOf = (l: string) => BOARD_LOCATIONS.find((x) => x.name === l)!.kingdom;

/** The same draws each time for the same words. */
function chance(words: string) {
  let x = [...words].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
  const next = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  return { next, pick: <T>(from: readonly T[]) => from[Math.floor(next() * from.length)] };
}

interface Setup {
  seed: string;
  difficulty: string;
  players: number;
  adversary: string;
  foes: string[];
  skulls: { on: string[]; each: number };
  monuments?: { id: string; location: string }[];
}
type Message =
  | { type: 'foe'; foe: string; location: string }
  | { type: 'turn'; month: number; turn: number }
  | { type: 'status'; levels: Record<string, number> }
  | { type: 'monuments'; states: Record<string, number> }
  | { type: 'seals'; open: number[][] };
interface Game {
  name: string;
  expansion: 'core' | 'alliances' | 'covenant';
  setup: Setup;
  power: Record<(typeof POWER_SKULLS)[number], number>;
  /** What the companion says before the first skull, and after each. */
  turns: Message[][];
}

const TURNS = 40;
/** A made-up game for the table: nothing here is a real one's. */
function madeUp(adversary: string, expansion: Game['expansion'], nth: number): Game {
  const name = `${adversary} ${expansion}`;
  const { next, pick } = chance(name);
  const ofLevel = (level: number) =>
    Object.keys(FOE_BY_ID).filter((id) => FOE_BY_ID[id].level === level);
  const foes = [2, 3, 4].map((level) => pick(ofLevel(level)));
  const gritty = expansion !== 'covenant' && nth % 4 === 3;
  const kinds = ['Bazaar', 'Citadel', 'Sanctuary', 'Village'];
  const monuments =
    expansion !== 'covenant'
      ? undefined
      : SIDES.map((side, i) => {
          const { id, building } = MONUMENT_CARDS[(nth + i * 3) % MONUMENT_CARDS.length];
          const at = (l: (typeof BOARD_LOCATIONS)[number]) =>
            l.building === building && l.kingdom === side;
          return { id, location: BOARD_LOCATIONS.find(at)!.name };
        });
  const states = Object.fromEntries((monuments ?? []).map((m) => [m.id, 0]));
  const turns: Message[][] = [
    foes.map((foe) => ({ type: 'foe', foe, location: pick(PLACES) }) as Message),
  ];
  const open: number[][] = [];
  for (let i = 1; i <= TURNS; i++) {
    const said: Message[] = [];
    if (next() < 0.4) said.push({ type: 'foe', foe: pick(foes), location: pick(PLACES) });
    if (i % 9 === 0) said.push({ type: 'foe', foe: 'companion-quest', location: pick(PLACES) });
    // It arrives, then moves away when beaten back.
    if (i >= 14 && i % 7 === 0) said.push({ type: 'foe', foe: adversary, location: pick(PLACES) });
    if (i % 3 === 1 && open.length < 12)
      said.push({ type: 'seals', open: [...open, open[open.length] ?? [i % 3, (i >> 2) % 4]] });
    if (i % 8 === 0)
      said.push({
        type: 'status',
        levels: Object.fromEntries(foes.map((f) => [f, pick([1, 2, 3, 4])])),
      });
    const m = monuments?.[Math.floor(i / 6) - 1];
    if (m && i % 6 === 0) states[m.id] = 1;
    if (monuments && i === 32) states[monuments[0].id] = 2;
    if (monuments) said.push({ type: 'monuments', states: { ...states } });
    said.push({ type: 'turn', month: 1 + Math.floor(i / 7), turn: 1 + (i % 7) });
    turns.push(said);
    const last = said.find((x) => x.type === 'seals');
    if (last?.type === 'seals') open.splice(0, open.length, ...last.open);
  }
  const power = { blight: 0, omen: 0, fire: 0, frost: 0 };
  if (expansion === 'alliances') for (const k of POWER_SKULLS) power[k] = pick([0, 2, 4, 6]);
  return {
    name,
    expansion,
    setup: {
      seed: name,
      difficulty: gritty ? 'Gritty' : 'Heroic',
      players: (nth % 4) + 1,
      adversary,
      foes,
      skulls: gritty
        ? { on: kinds, each: 1 }
        : { on: [kinds[nth % 4], kinds[(nth + 1) % 4]], each: 2 },
      monuments,
    },
    power,
    turns,
  };
}

/** `cleanses`: skulls the players take off each turn. With none, the supply soon runs out. */
function play({ name, expansion, setup, power, turns }: Game, cleanses: number) {
  const { next, pick } = chance(`${name} ${cleanses}`);
  vi.spyOn(Math, 'random').mockImplementation(chance(`${name} table`).next);
  const expansions = expansion === 'core' ? [] : [expansion];
  const heroes = [...heroesIn(expansions)]
    .reverse()
    .slice(0, setup.players)
    .map((h, i) => ({ heroId: h.id, homeKingdom: SIDES[i] }));
  store().openFromCompanion(null);
  store().setupFromCompanion(setup);
  const { config } = store().session;
  expect(config.adversary).toBe(setup.adversary);
  expect(Object.values(config.foes)).toEqual(setup.foes);
  expect(config.monuments ?? []).toEqual(setup.monuments ?? []);
  if (expansion !== 'alliances') store().chooseHeroes(heroes);
  else
    // A companion can't start one of these yet: the players set it up here.
    store().newGame({
      ...createDefaultConfig(),
      ...config,
      expansions,
      powerSkulls: power,
      heroes,
    });

  const all: Tally = { ...none(), ...power, plain: 24 - sumPower(power) };
  const read = (l: string) =>
    Object.fromEntries(KINDS.map((k) => [k, skullsOf(board(), l, k)])) as Tally;
  const at = Object.fromEntries(BUILDINGS.map((l) => [l, read(l)]));
  const sites = new Map((setup.monuments ?? []).map((m) => [m.location, m.id]));
  for (const l of BOARD_LOCATIONS)
    if (l.building)
      expect(sum(at[l.name])).toBe(
        setup.skulls.on.includes(l.building) && !sites.has(l.name) ? setup.skulls.each : 0,
      );
  const [inTower, waiting] = [none(), none()];
  const gone: Record<string, Tally> = {};
  const built = new Map<string, string>();
  const told: Record<string, number> = {};
  const foes = new Map<string, string>();
  const marks = new Set([...sites].map(([l, id]) => `${foundationId(id)}@${l}`));
  let adversary: string | undefined;
  let open: number[][] = [];
  let nth = 0;

  const check = (when: string) => {
    const bag = { ...all };
    for (const t of [...Object.values(at), inTower, waiting, ...Object.values(gone)])
      for (const k of KINDS) if (k !== 'doom') bag[k] -= t[k];
    const { doom: _, ...left } = bag;
    const now = board();
    const dropped = store().skullDropCount;
    const special = KINDS.filter((k) => k !== 'plain');
    expect(
      {
        bag: skullBag(now, dropped),
        left: skullsLeft(now, dropped),
        inTower: specialInTower(now).sort(),
        waiting: Object.fromEntries(KINDS.map((k) => [k, pendingOf(now, k)])),
        at: Object.fromEntries(BUILDINGS.map((l) => [l, read(l)])),
        destroyed: BUILDINGS.filter((l) => buildingAt(now, l).destroyed),
        built: BUILDINGS.flatMap((l) => (monumentAt(now, l) ? [[l, monumentAt(now, l)]] : [])),
        foes: foesOf(now)
          .map((f) => `${f.id}@${f.location}`)
          .sort(),
        adversary: adversaryOf(now)?.location,
        marks: PLACES.flatMap((l) => markersAt(now, l).map((m) => `${m}@${l}`)).sort(),
      },
      `${name}, ${when}`,
    ).toEqual({
      bag: left,
      left: sum({ ...bag, doom: 0 }),
      inTower: special.flatMap((k) => Array<string>(inTower[k]).fill(k)).sort(),
      waiting,
      at,
      destroyed: BUILDINGS.filter((l) => gone[l]),
      built: BUILDINGS.flatMap((l) => (built.has(l) ? [[l, built.get(l)]] : [])),
      foes: [...foes].map(([id, l]) => `${id}@${l}`).sort(),
      adversary,
      marks: [...marks].sort(),
    });
  };
  const fall = (l: string) => {
    gone[l] = at[l];
    at[l] = none();
    built.delete(l);
  };
  const reload = (when: string) => {
    const saved = serializeSession(store().captureSession());
    const was = JSON.stringify(board());
    store().openFromCompanion(null);
    store().openFromCompanion(JSON.parse(saved));
    expect(JSON.stringify(board()), `${name}, ${when}`).toBe(was);
    check(when);
  };
  const hear = (m: Message) => {
    if (m.type === 'seals') open = m.open;
    else if (m.type === 'status') store().statusFromCompanion(m.levels);
    else if (m.type === 'turn') {
      store().turnFromCompanion(m.month, m.turn);
      expect(store().session.progress).toMatchObject({ month: m.month, turn: m.turn });
    } else if (m.type === 'monuments') {
      store().monumentsFromCompanion(m.states);
      for (const [l, id] of sites) {
        if (m.states[id] === (told[id] ?? 0)) continue;
        told[id] = m.states[id];
        marks.delete(`${foundationId(id)}@${l}`);
        if (told[id] === 1) built.set(l, id);
        else if (built.has(l)) fall(l);
      }
    } else {
      const id = `m${++nth}`;
      store().foeFromCompanion({ id, foe: m.foe, location: m.location });
      if (m.foe === setup.adversary) adversary = m.location;
      else if (setup.foes.includes(m.foe)) foes.set(`${m.foe}-c${id}`, m.location);
      else {
        // One of each quest's token, which moves on to the next quest.
        if (/quest|goal/.test(m.foe))
          for (const x of marks) if (x.startsWith(`${m.foe}@`)) marks.delete(x);
        marks.add(`${m.foe}@${m.location}`);
      }
    }
  };

  turns[0].forEach(hear);
  check('setup');
  let ended = 'month 6';
  const did = { drops: 0, out: 0, fell: 0, rebuilt: 0, cleansed: 0 };
  game: for (let i = 1; i < turns.length; i++) {
    for (let n = 0; n < cleanses; n++) {
      const l = pick(BUILDINGS.filter((x) => sum(at[x])));
      if (!l) break;
      const kind = pick(KINDS.filter((k) => at[l][k]));
      store().removeSkull(l, 1, kind);
      at[l][kind]--;
      did.cleansed++;
      check(`turn ${i}, cleanse`);
    }
    for (const [id, l] of foes) {
      const luck = next();
      if (luck < 0.05) {
        store().removeFoe(id);
        foes.delete(id);
      } else if (luck < 0.25) {
        const to = pick(neighborsOf(l));
        store().moveToken(id, to);
        foes.set(id, to);
      }
    }
    const ruin = pick(Object.keys(gone).filter((l) => !sites.has(l)));
    if (ruin && next() < 0.2) {
      store().restoreBuilding(ruin);
      delete gone[ruin];
      did.rebuilt++;
      check(`turn ${i}, rebuild`);
    }
    if (!skullsLeft(board(), store().skullDropCount)) {
      ended = `no skulls, turn ${i}`;
      break;
    }
    const before = skullBag(board(), store().skullDropCount);
    store().dropSkull();
    const after = skullBag(board(), store().skullDropCount);
    const drawn = KINDS.filter((k) => k !== 'doom' && before[k] !== after[k]);
    expect(drawn).toHaveLength(1);
    inTower[drawn[0]]++;
    did.drops++;
    if (expansion === 'covenant' && next() < 0.3) {
      store().dropDoomSkull();
      inTower.doom++;
    }
    check(`turn ${i}, drop`);
    turns[i].forEach(hear);
    check(`turn ${i}, events`);

    const out: Partial<Record<Kind, (typeof SIDES)[number][]>> = {};
    for (const k of KINDS)
      for (let n = inTower[k]; n > 0; n--)
        if (open.length && next() < 0.45) (out[k] ??= []).push(SIDES[pick(open)[1]]);
    const fallen = Object.entries(out) as [Kind, (typeof SIDES)[number][]][];
    if (fallen.length) {
      const total = fallen.reduce((n, [, sides]) => n + sides.length, 0);
      store().collectSkulls(total, out);
      did.out += total;
      for (const [k, sides] of fallen) {
        inTower[k] -= sides.length;
        waiting[k] += sides.length;
      }
      check(`turn ${i}, skulls out`);
      if (next() < 0.2) reload(`turn ${i}, reload with skulls waiting`);
      for (const [k, sides] of fallen)
        for (const side of sides) {
          const stand = BUILDINGS.filter((l) => !gone[l] && takesSkulls(board(), l));
          const l = pick(stand.filter((x) => kingdomOf(x) === side)) ?? pick(stand);
          if (!l) {
            ended = `no buildings, turn ${i}`;
            break game;
          }
          store().placeSkulls({ [l]: 1 }, k);
          waiting[k]--;
          at[l][k]++;
          // The Endless Necropolis can hold any number.
          if (sum(at[l]) >= 4 && built.get(l) !== 'endless-necropolis') {
            fall(l);
            did.fell++;
          }
          check(`turn ${i}, ${k} skull on ${l}`);
        }
    }
    if (i % 4 === 0) reload(`turn ${i}, reload`);
  }
  if (cleanses) expect(adversary).toBeDefined();
  vi.mocked(Math.random).mockRestore();
  const { meta: _, ...rest } = JSON.parse(serializeSession(store().captureSession()));
  return { ended, did, rest };
}

beforeAll(() => {
  store().registerBoard(
    new ManualBoardSource(new BoardStateController()),
    { set: vi.fn(), get: () => null, subscribe: () => () => {} } as never,
    {} as never,
  );
});

const GAMES = (['core', 'alliances', 'covenant'] as const).flatMap((expansion, e) =>
  ADVERSARY_ROSTER.map((a, i) => madeUp(a.id, expansion, e + i)),
);

it('covers every adversary in every expansion', () => expect(GAMES).toHaveLength(8 * 3));

it.each(GAMES.map((g) => [g.name, g] as const))('%s', (_, game) => {
  for (const cleanses of [0, 1, 2]) expect(play(game, cleanses)).toEqual(play(game, cleanses));
});
