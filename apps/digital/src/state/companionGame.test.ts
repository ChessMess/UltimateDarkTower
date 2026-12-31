/** A game that a companion app sets up here, on a real board. */
import {
  BoardStateController,
  adversaryOf,
  buildingAt,
  markersAt,
  monumentAt,
  neighborsOf,
  skullsAt,
  foesOf,
  heroesOf,
  skullTokenId,
} from 'ultimatedarktowerboard';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD_LOCATIONS, TREASURES } from '@/lib/udtData';
import { advantagesOf, fighting, rivalFrom } from '@/lib/advantages';
import { foundationAt } from '@/lib/monuments';
import { deserializeSession, doomAt, powerCount, skullsLeft } from '@/session';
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

  it('counts the hero in the companion’s battle, and pays for what they spend', () => {
    store().setupFromCompanion(SETUP);
    store().chooseHeroes([
      { heroId: 'brutal-warlord', homeKingdom: 'north' },
      { heroId: 'spymaster', homeKingdom: 'east' },
    ] as never);
    store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Bone Hills' });
    store().placeHero('brutal-warlord', 'Rimeweald');
    store().placeHero('spymaster', 'Bone Hills');
    const fight = { id: 'f', foe: 'oreks', left: null, more: true, fresh: true };
    const now = (more: object = {}) =>
      fighting(store().session, board(), { ...fight, traits: ['Magic'], ...more });
    // It's the Warlord's turn, but only the Spymaster is with the foe, and may still be told not to be the one.
    expect(now()).toMatchObject({ hero: 'spymaster', cap: 10 });
    expect(now({ hero: 'brutal-warlord' })).toMatchObject({ hero: 'brutal-warlord', count: null });
    // Which foe it is: only one next door to a hero who can reach that far.
    store().foeFromCompanion({ id: '2', foe: 'oreks', location: neighborsOf('Bone Hills')[0]! });
    const [here, next] = foesOf(board()).map((f) => f.id);
    expect(now()!.foes).toEqual([here]);
    expect(now({ hero: 'brutal-warlord' })!.foes).not.toContain(here);
    const reach = TREASURES.find((t) => /can Battle a foe on an adjacent/.test(t.text ?? ''))!.name;
    const carry = (treasures: string[]) =>
      store().updatePlayerBoard('spymaster', (pb) => ({ ...pb, treasures }));
    carry([reach]);
    expect(now()!.foes).toEqual([here, next]);
    carry([]);
    store().removeFoe(next!);

    const give = (list: 'potions' | 'treasures', name: string) =>
      store().updatePlayerBoard('spymaster', (pb) => ({ ...pb, [list]: [...pb[list], name] }));
    const before = now()!.count!;
    give('treasures', 'Scroll of Burning Sands');
    give('potions', "Potion of Fortune's Favor");
    expect(now()!.count).toBe(before);
    const offers = (traits: string[]) =>
      advantagesOf(store().session, board(), store().session.playerBoards[1], 'Bone Hills', {
        ...rivalFrom('oreks', 'Bone Hills')!,
        traits: traits as never,
      }).offers;
    // Its traits are the companion's.
    expect(offers(['Beast']).map((o) => o.gives)).toEqual([1]);
    const [scroll, potion] = ['Scroll of Burning Sands', "Potion of Fortune's Favor"].map((n) =>
      offers(['Magic']).find((o) => o.name === n)!,
    );
    expect([scroll.gives, potion.gives]).toEqual([4, 1]);
    store().spendOffer('spymaster', scroll);
    store().spendOffer('spymaster', potion);
    const { treasures, potions } = store().session.playerBoards[1];
    expect([treasures, potions]).toEqual([[], []]);
    expect(store().session.decks.treasures.draw.at(-1)).toBe('Scroll of Burning Sands');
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

  it('starts an Alliances game with its power skulls among the 24, and moves the guild quest', () => {
    store().setupFromCompanion({
      ...SETUP,
      power: { blight: 2, omen: 11, fire: 99, frost: -1, gold: 3 } as never,
    });
    expect(store().session.config.expansions).toEqual(['alliances']);
    expect(store().session.guilds?.influence).toBe(8);
    expect(powerCount(board(), 'powerInGame')).toEqual({ blight: 2, omen: 11, fire: 0, frost: 0 });
    expect(skullsLeft(board(), 0)).toBe(8);
    store().foeFromCompanion({ id: '1', foe: 'guild-quest', location: 'Bone Hills' });
    store().foeFromCompanion({ id: '2', foe: 'guild-quest', location: 'Dayside' });
    expect(markersAt(board(), 'Bone Hills')).toEqual([]);
    expect(markersAt(board(), 'Dayside')).toEqual(['guild-quest']);
  });

  const MONUMENTS = [
    { id: 'moonstone-temple', location: "Egan's End" },
    { id: 'endless-necropolis', location: 'Dayside' },
  ];
  const reopen = () => {
    const saved = JSON.stringify(store().captureSession());
    store().openFromCompanion(null);
    store().openFromCompanion(JSON.parse(saved));
  };
  const at = (l: string) => [
    monumentAt(board(), l),
    skullsAt(board(), l),
    buildingAt(board(), l).destroyed,
  ];

  it('starts a Covenant game with foundations, which hold no skulls, and does so again on a reset', () => {
    store().setupFromCompanion({
      ...SETUP,
      skulls: { on: ['Bazaar', 'Citadel', 'Sanctuary', 'Village'], each: 1 },
      monuments: [...MONUMENTS, { id: 'moonstone-temple', location: 'Nowhere' }],
    });
    for (let i = 0; i < 2; i++) {
      expect(store().session.config.expansions).toEqual(['covenant']);
      expect(store().session.decks.treasures.market).toHaveLength(4);
      for (const { id, location } of MONUMENTS) {
        expect(foundationAt(board(), location)).toBe(id);
        store().addSkull(location, 1);
        store().placeSkulls({ [location]: 1 });
        expect(skullsAt(board(), location)).toBe(0);
      }
      expect(skullsLeft(board(), 0)).toBe(24 - 14);
      store().addSkull('Bone Hills', 1);
      store().resetSession();
    }
  });

  it('builds and destroys Monuments as told, once each, whatever the table has lost since', () => {
    store().setupFromCompanion({ ...SETUP, skulls: { on: [], each: 0 }, monuments: MONUMENTS });
    store().setOfferings('moonstone-temple', 5);
    const states = { 'moonstone-temple': 1, 'endless-necropolis': 0, junk: 1 };
    store().monumentsFromCompanion(states);
    expect(at("Egan's End")).toEqual(['moonstone-temple', 0, false]);
    expect(at('Dayside')).toEqual([undefined, 0, false]);

    store().addSkull("Egan's End", 4);
    expect(at("Egan's End")).toEqual([undefined, 0, true]);
    expect(skullsLeft(board(), 0)).toBe(20); // all four leave the game
    reopen();
    store().monumentsFromCompanion(states);
    expect(at("Egan's End")).toEqual([undefined, 0, true]);
    store().monumentsFromCompanion({ ...states, 'moonstone-temple': 2 });
    expect(skullsLeft(board(), 0)).toBe(20);

    // Built and destroyed in the app while this window was closed.
    store().monumentsFromCompanion({ 'endless-necropolis': 2 });
    expect([...at('Dayside'), foundationAt(board(), 'Dayside')]).toEqual([
      undefined,
      0,
      true,
      undefined,
    ]);
    expect(skullsLeft(board(), 0)).toBe(20);
  });

  it('builds a Monument whose foundation was taken off by mistake', () => {
    store().setupFromCompanion({ ...SETUP, monuments: MONUMENTS });
    store().setSpaceMarker('Dayside', 'foundation-endless-necropolis', false);
    store().monumentsFromCompanion({ 'endless-necropolis': 1 });
    expect(at('Dayside')[0]).toBe('endless-necropolis');
  });

  it('destroys the Colossus where it was moved to, not where it was built', () => {
    const monuments = [{ id: 'colossus-of-bjorn', location: "Egan's End" }];
    store().setupFromCompanion({ ...SETUP, skulls: { on: [], each: 0 }, monuments });
    store().monumentsFromCompanion({ 'colossus-of-bjorn': 1 });
    store().moveColossus("Egan's End", 'Bone Hills');
    store().monumentsFromCompanion({ 'colossus-of-bjorn': 2 });
    expect(Object.values(board().tokens).filter((t) => t.location === 'Bone Hills')).toEqual([]);
    expect(Object.values(board().tokens).some((t) => t.typeId === 'monument')).toBe(false);
  });

  it('places a wasteland, and takes it back for good', () => {
    store().setupFromCompanion({ ...SETUP, monuments: MONUMENTS });
    store().foeFromCompanion({ id: '9', foe: 'wasteland', location: 'Bone Hills' });
    expect(markersAt(board(), 'Bone Hills')).toEqual(['wasteland']);
    store().undoArrival();
    reopen();
    expect(markersAt(board(), 'Bone Hills')).toEqual([]);
  });

  it('places tokens, and moves a quest’s on to the next quest', () => {
    store().setupFromCompanion(SETUP);
    store().foeFromCompanion({ id: '1', foe: 'siege-tree', location: 'Rimeweald' });
    store().foeFromCompanion({ id: '2', foe: 'siege-tree', location: 'Copper Grove' });
    store().foeFromCompanion({ id: '3', foe: 'adversary-quest', location: 'Bone Hills' });
    store().foeFromCompanion({ id: '4', foe: 'adversary-quest', location: 'Rimeweald' });
    expect(markersAt(board(), 'Copper Grove')).toEqual(['siege-tree']);
    expect(markersAt(board(), 'Rimeweald').sort()).toEqual(['adversary-quest', 'siege-tree']);
    expect(markersAt(board(), 'Bone Hills')).toEqual([]);
    store().undoArrival();
    expect(markersAt(board(), 'Bone Hills')).toEqual(['adversary-quest']);
    expect(markersAt(board(), 'Rimeweald')).toEqual(['siege-tree']);
  });

  it('takes off the tokens of finished quests and closed dungeons, and nothing else', () => {
    store().setupFromCompanion(SETUP);
    for (const [i, [foe, location]] of [
      ['companion-quest', 'Rimeweald'],
      ['main-goal', 'Rimeweald'],
      ['wasteland', 'Rimeweald'],
      ['dungeon-shrine', 'Copper Grove'],
      ['dungeon-shrine', 'Bone Hills'],
      ['dungeon-cave', 'Dayside'],
    ].entries())
      store().foeFromCompanion({ id: `${i}`, foe, location });
    store().questsFromCompanion([
      ['main-goal', 'Rimeweald'],
      ['dungeon-shrine', 'Bone Hills'],
      ['dungeon-cave', null],
    ]);
    expect(markersAt(board(), 'Rimeweald').sort()).toEqual(['main-goal', 'wasteland']);
    expect(markersAt(board(), 'Copper Grove')).toEqual([]);
    expect(markersAt(board(), 'Bone Hills')).toEqual(['dungeon-shrine']);
    expect(markersAt(board(), 'Dayside')).toEqual(['dungeon-cave']);
  });

  it('puts a skull with no building left back in its supply', () => {
    store().setupFromCompanion(SETUP);
    const left = skullsLeft(board(), 2);
    store().boardSource!.load({
      ...board(),
      meta: {
        ...board().meta,
        skullsPending: 2,
        skullsCollected: 2,
        skullsFrom: ['east', 'north'],
      },
    });
    expect(skullsLeft(board(), 2)).toBe(left);
    store().returnSkull('plain', 'east');
    expect(board().meta).toMatchObject({ skullsPending: 1, skullsFrom: ['north'] });
    expect(skullsLeft(board(), 2)).toBe(left + 1);
    store().returnSkull('doom', 'east');
    expect(board().meta).toMatchObject({ skullsPending: 1 });
  });

  it('takes off the defeated foe it is told of, and nothing else', () => {
    store().setupFromCompanion(SETUP);
    store().placeHero('spymaster', 'Bone Hills');
    store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Bone Hills' });
    store().foeFromCompanion({ id: '2', foe: 'oreks', location: 'Rimeweald' });
    const [first, second] = foesOf(board()).map((f) => f.id);
    store().foeGoneFromCompanion('spymaster');
    store().foeGoneFromCompanion('nobody');
    expect(board().tokens.spymaster).toBeDefined();
    store().foeGoneFromCompanion(second!);
    store().foeGoneFromCompanion(second!);
    expect(foesOf(board()).map((f) => f.id)).toEqual([first]);
    // Its arrival was still being shown.
    expect(store().arrival).toBeNull();
  });

  it('gives each level of foes the status it is told', () => {
    store().setupFromCompanion(SETUP);
    store().foeFromCompanion({ id: '1', foe: 'oreks', location: 'Bone Hills' });
    store().statusFromCompanion({ oreks: 3, dragons: 9, nobody: 1 });
    store().foeFromCompanion({ id: '2', foe: 'oreks', location: 'Rimeweald' });
    expect(foesOf(board()).map((f) => f.data?.status)).toEqual(['savage', 'savage']);
  });

  it('drops a skull for a battle card without ending the turn', () => {
    const count = () => store().towerSource.getSkullDropCount();
    useGameStore.setState({ dropsAllowed: true });
    const before = count();
    store().dropExtraSkull();
    expect([count() - before, store().dropsAllowed]).toEqual([1, true]);
    store().dropSkull();
    expect([count() - before, store().dropsAllowed]).toEqual([2, false]);
  });

  it('keeps doom skulls apart: their own supply, never cleansed, gone with the building', () => {
    store().setupFromCompanion({ ...SETUP, skulls: { on: [], each: 0 }, monuments: MONUMENTS });
    const left = () => skullsLeft(board(), store().towerSource.getSkullDropCount());
    store().collectSkulls(store().towerSource.getSkullDropCount()); // left by other tests
    store().adjustPendingSkulls(-99);
    store().adjustSupply(24 - left());
    store().dropSkull();
    store().dropDoomSkull();
    store().dropDoomSkull();
    expect(left()).toBe(23);
    store().collectSkulls(3, { doom: ['north', 'north'] });
    expect(board().meta).toMatchObject({ skullsPending: 1, doomPending: 2 });
    expect(left()).toBe(23);
    store().placeSkulls({ 'Upper Ice Fangs': 1 }, 'doom');
    store().placeSkulls({ 'Upper Ice Fangs': 1 }, 'doom');
    store().placeSkulls({ 'Upper Ice Fangs': 1 });
    store().removeSkull('Upper Ice Fangs', 9);
    reopen();
    expect(at('Upper Ice Fangs').concat(doomAt(board(), 'Upper Ice Fangs'))).toEqual([
      undefined,
      2,
      false,
      2,
    ]);
    expect(left()).toBe(24);
    store().addSkull('Upper Ice Fangs', 2);
    expect(at('Upper Ice Fangs').concat(doomAt(board(), 'Upper Ice Fangs'))).toEqual([
      undefined,
      0,
      true,
      0,
    ]);
    expect(left()).toBe(22); // both ordinary ones are gone for good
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
