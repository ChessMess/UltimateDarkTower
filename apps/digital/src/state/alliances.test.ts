import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenArt } from '@udtc/assets/tokens';
import { BoardStateController, buildingAt } from 'ultimatedarktowerboard';
import { cardText, heroSheet } from '@/features/player-board/cardText';
import { COMPANION_CARDS, createSeed, EXPANSIONS } from '@/lib/udtData';
import {
  applySeedToConfig,
  addInfluence,
  changeRank,
  companionWaiting,
  createDefaultConfig,
  deserializeSession,
  effectsOf,
  fullDeck,
  guildAt,
  GUILDS,
  hallOf,
  heroesIn,
  monthEndInfluence,
  POWER_SKULLS,
  powerAt,
  recruit,
  serializeSession,
  setFallen,
  setSide,
  skullBag,
  skullsLeft,
  sumPower,
  treasureCap,
} from '@/session';
import { ManualBoardSource, skullsOf } from '@/sources/ManualBoardSource';

vi.mock('@/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/session')>()),
  saveToLocalStorage: vi.fn(),
}));
const { useGameStore } = await import('./gameStore');
const store = () => useGameStore.getState();
const board = () => store().boardSource!.getState();
const bag = () => skullBag(board(), store().skullDropCount);
const inBox = (name: string) =>
  EXPANSIONS['Alliances'].categories.find((c) => c.name === name)!.components.map((c) => c.name!);

const POWER = { blight: 2, omen: 1, fire: 4, frost: 1 };
const start = (powerSkulls = POWER, autoPlaceSkulls = true) =>
  store().newGame({
    ...createDefaultConfig(),
    expansions: ['alliances'],
    heroes: [{ heroId: 'haunted-recluse', homeKingdom: 'north' }],
    powerSkulls,
    autoPlaceSkulls,
  });

/** Every power skull is in one place, and the bag holds just what's left of the supply. */
function balanced() {
  const now = bag();
  expect(now.plain + sumPower(now)).toBe(skullsLeft(board(), store().skullDropCount));
  expect(Math.min(...Object.values(now))).toBeGreaterThanOrEqual(0);
}

beforeEach(() => {
  if (!store().boardSource)
    store().registerBoard(
      new ManualBoardSource(new BoardStateController()),
      {} as never,
      {} as never,
    );
});

describe('an Alliances game', () => {
  it('adds its treasures and two heroes, each with their text', () => {
    const added = fullDeck('treasures', ['alliances']);
    expect(added.slice().sort()).toEqual([...fullDeck('treasures'), ...inBox('Treasures')].sort());
    expect(added.filter((c) => !cardText('treasures', c))).toEqual([]);
    const heroes = heroesIn(['alliances']).filter((h) => h.source === 'alliances');
    expect(heroes.map((h) => h.name)).toEqual(['Archwright', 'Haunted Recluse']);
    for (const h of heroes) expect(heroSheet(h.id, 'east').tiles).toHaveLength(3);
    const base = createDefaultConfig();
    const { seed } = createSeed({
      source: 'Core',
      playerCount: 1,
      adversary: 'Ashstrider',
      ally: 'Gleb',
      difficulty: 'Heroic',
      foes: ['Shadow Wolves', 'Lemures', 'Dragons'],
      expansions: ['Alliances'],
    });
    expect(applySeedToConfig(base, seed).expansions).toEqual(['alliances']);
  });

  it('draws the starting skulls from a bag of 24 that holds the power skulls', () => {
    start({ blight: 8, omen: 8, fire: 8, frost: 0 }); // no regular skull is left
    const placed = Object.values(board().tokens).filter((t) => t.typeId === 'skull' && t.n);
    expect(placed).toHaveLength(8);
    for (const t of placed) expect(sumPower(powerAt(board(), t.location))).toBe(2);
    expect(bag().plain).toBe(0);
    balanced();
  });

  it('keeps count of every kind through a game', () => {
    start();
    balanced();
    const spots = ['Dayside', 'Duwani', 'Arkartus', 'Upper Ice Fangs'];
    const kinds = ['plain', ...POWER_SKULLS] as const;
    // What the bag must hold, kept apart from the store's own sums.
    const expected = { ...bag() };
    const lost: Record<string, Partial<typeof expected>> = {};
    let lostPower = false; // in any collapse: `lost` keeps only each building's last
    const on = (spot: string) =>
      Object.fromEntries(kinds.map((k) => [k, skullsOf(board(), spot, k)])) as typeof expected;
    const giveBack = (some: Partial<typeof expected>) => {
      for (const k of kinds) expected[k] += some[k] ?? 0;
    };
    for (let turn = 0; turn < 120; turn++) {
      const spot = spots[turn % 4];
      if (buildingAt(board(), spot).destroyed) {
        store().restoreBuilding(spot);
        giveBack(lost[spot]);
        expect(bag()).toEqual(expected);
      }
      if (skullsLeft(board(), store().skullDropCount) > 0) {
        const before = bag();
        store().dropExtraSkull();
        const drawn = kinds.filter((k) => bag()[k] !== before[k]);
        expect(drawn).toHaveLength(1);
        const [kind] = drawn;
        expected[kind]--;
        expect(bag()).toEqual(expected);
        store().collectSkulls(1, { [kind]: ['north'] });
        expect(bag()).toEqual(expected);
        const there = on(spot);
        there[kind]++;
        store().placeSkulls({ [spot]: 1 }, kind);
        if (buildingAt(board(), spot).destroyed) {
          lost[spot] = there;
          lostPower ||= sumPower(there) > 0;
        } else expect(on(spot)).toEqual(there);
        expect(bag()).toEqual(expected);
      }
      for (const kind of kinds)
        if (turn % 3 && skullsOf(board(), spots[turn % 2], kind)) {
          store().removeSkull(spots[turn % 2], 1, kind);
          expected[kind]++;
        }
      expect(bag()).toEqual(expected);
    }
    expect(lostPower).toBe(true);
    expect(board().meta!.skullsPending).toBe(0);
    const saved = serializeSession(store().captureSession());
    store().openFromCompanion(JSON.parse(saved));
    expect(bag()).toEqual(expected);
    expect(deserializeSession(saved).config.powerSkulls).toEqual(POWER);
  });

  it('loses the power skulls of a destroyed building until it is rebuilt', () => {
    start({ blight: 2, omen: 0, fire: 0, frost: 0 }, false);
    store().addSkull('Dayside', 2, 'blight');
    store().addSkull('Dayside', 2, 'plain');
    expect(bag()).toMatchObject({ plain: 20, blight: 0 });
    store().restoreBuilding('Dayside');
    expect(bag()).toMatchObject({ plain: 22, blight: 2 });
  });

  it('swaps a power skull in the bag for a regular one', () => {
    start({ blight: 1, omen: 0, fire: 0, frost: 0 }, false);
    store().swapPowerSkull('blight', -1);
    store().swapPowerSkull('blight', -1);
    expect(bag()).toMatchObject({ plain: 24, blight: 0 });
    store().swapPowerSkull('frost', 1);
    expect(bag()).toMatchObject({ plain: 23, frost: 1 });
  });
});

it('has no power skulls in other games', () => {
  store().newGame({ ...createDefaultConfig(), powerSkulls: POWER });
  expect(sumPower(bag())).toBe(0);
});

it('has a 3D piece for every kind of skull', () => {
  const kinds = ['doom', ...POWER_SKULLS].map((kind) => `${kind}-skull`);
  expect(Object.keys(tokenArt.skull).sort()).toEqual(['skull', ...kinds].sort());
});

describe('the guilds', () => {
  const guilds = () => store().session.guilds!;
  const scouts = () => guilds().seats['arcane-scouts'];
  const change = (fn: Parameters<ReturnType<typeof store>['updateCards']>[0]) =>
    store().updateCards(fn);
  const raise = () => change((s) => changeRank(s, 'arcane-scouts', 1));
  const lower = () => change((s) => changeRank(s, 'arcane-scouts', -1));

  it('says what a rank does from the side in use, and keeps the side', () => {
    start();
    const says = () => effectsOf('paladins-order', guilds().seats['paladins-order'])[0];
    expect(says()).toBe('You cannot Cleanse.');
    change((s) => setSide(s, 'paladins-order', 'B'));
    expect(says()).toBe('At the end of your turn, lose 3[W].');
    const saved = deserializeSession(serializeSession(store().session));
    expect(saved.guilds!.seats['paladins-order'].side).toBe('B');
    change((s) => setSide(s, 'paladins-order', 'A'));
    expect(says()).toBe('You cannot Cleanse.');
  });

  it('are dealt one to a kingdom, each with its own three companions', () => {
    start();
    expect(guilds().influence).toBe(8);
    const seats = GUILDS.map(({ id }) => guilds().seats[id]);
    expect(seats.map((s) => s.kingdom).sort()).toEqual(['east', 'north', 'south', 'west']);
    for (const { id, name } of GUILDS) {
      const { rank, companions } = guilds().seats[id];
      expect(rank).toBe(1);
      const own = COMPANION_CARDS.filter((c) => c.guild === name).map((c) => c.name);
      expect([...companions].sort()).toEqual(own.sort());
      expect(guildAt(guilds(), hallOf(id, guilds().seats[id]))?.id).toBe(id);
    }
  });

  it('send each companion once, as they reach its rank', () => {
    start();
    const take = () => change((s) => recruit(s, 'arcane-scouts', 'haunted-recluse'));
    const mine = () => store().session.playerBoards[0].companions;
    take(); // nobody waits at rank 1
    expect(mine()).toEqual([]);
    raise();
    const first = companionWaiting(scouts())!;
    take();
    expect(mine()).toEqual([first]);
    lower();
    raise();
    expect(companionWaiting(scouts())).toBeNull();
    take();
    expect(mine()).toEqual([first]);
  });

  it('stay between ranks 1 and 4, and can never rise once their hall has fallen', () => {
    start();
    lower();
    expect(scouts().rank).toBe(1);
    for (let i = 0; i < 5; i++) raise();
    expect(scouts().rank).toBe(4);
    const hall = hallOf('arcane-scouts', scouts());
    store().addSkull(hall, 4, 'plain');
    change((s) => setFallen(s, 'arcane-scouts', true));
    store().restoreBuilding(hall);
    raise();
    expect(scouts()).toMatchObject({ rank: 1, fallen: true });
    expect(companionWaiting(scouts())).toBeNull();
    change((s) => setFallen(s, 'arcane-scouts', false));
    raise();
    expect(companionWaiting(scouts())).toBeTruthy();
  });

  it("give influence at a month's end for each standing building with no skulls", () => {
    start();
    expect(monthEndInfluence(board())).toBe(8); // the citadels and bazaars
    const citadel = hallOf('arcane-scouts', scouts());
    store().addSkull(citadel, 1, 'plain');
    expect(monthEndInfluence(board())).toBe(7);
    store().addSkull(citadel, 3, 'plain'); // it falls, and has no skulls
    expect(monthEndInfluence(board())).toBe(7);
    change((s) => addInfluence(s, -99));
    expect(guilds().influence).toBe(0);
  });

  it('are saved, and dealt to an Alliances save from before there were any', () => {
    start();
    raise();
    const saved = store().captureSession();
    expect(deserializeSession(serializeSession(saved)).guilds).toEqual(guilds());
    const old = deserializeSession(serializeSession({ ...saved, guilds: undefined }));
    expect(old.guilds?.influence).toBe(8);
    expect(Object.keys(old.guilds!.seats)).toHaveLength(4);
    for (const expansions of [[], ['covenant' as const]]) {
      store().newGame({ ...createDefaultConfig(), expansions });
      const other = store().captureSession();
      expect(other.guilds).toBeUndefined();
      expect(deserializeSession(serializeSession(other)).guilds).toBeUndefined();
    }
  });

  it('let the hero with Maxim carry four more treasures', () => {
    start();
    const pb = store().session.playerBoards[0];
    expect(treasureCap(pb)).toBe(4);
    expect(treasureCap({ ...pb, companions: ['Maxim'] })).toBe(8);
  });
});
