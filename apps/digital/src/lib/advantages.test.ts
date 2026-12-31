import { BoardStateController } from 'ultimatedarktowerboard';
import { describe, expect, it } from 'vitest';
import { cardText, heroSheet } from '@/features/player-board/cardText';
import {
  createDefaultConfig,
  createNewGameSession,
  type GameConfig,
  type PlayerBoard,
} from '@/session';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import {
  COMPANION_CARDS,
  GUILDS,
  HEROES,
  KINGDOMS,
  POTIONS_AND_GEAR,
  QUEST_ITEMS,
  TREASURES,
} from './udtData';
import { advantagesIn, advantagesOf, knowsCondition, rivalFrom, rivalsOf } from './advantages';

// Untethered, which reaches a whole kingdom, isn't here: it's not a tile of any hero's, so no board can hold it.
const everyText = [
  ...HEROES.flatMap((h) => {
    const s = heroSheet(h.id, 'north');
    return [...s.printed, ...s.tiles].map((v) => v.ability);
  }),
  ...KINGDOMS.map((k) => heroSheet('', k as 'north').kingdom.ability),
  ...POTIONS_AND_GEAR.map((g) => cardText(g.kind === 'gear' ? 'gear' : 'potions', g.name)),
  ...TREASURES.map((t) => cardText('treasures', t.name)),
  ...QUEST_ITEMS.map((q) => cardText('questItems', q.name)),
  ...COMPANION_CARDS.map((c) => cardText('companions', c.name)),
  ...GUILDS.flatMap((g) => [...g.effects.A, ...g.effects.B]),
].filter((t): t is string => !!t);

describe('reading the cards', () => {
  it('finds every advantage that is printed', () => {
    for (const t of everyText.filter((x) => !x.startsWith('Battlements give you +2')))
      expect(advantagesIn(t).length, t).toBe((t.match(/\+\d+ \w+ Advantage/g) ?? []).length);
    // Those that speak of advantages without giving a number, each handled by name.
    expect(everyText.filter((t) => /advantage/i.test(t) && !advantagesIn(t).length).sort()).toEqual(
      [
        'Battlements give you +2 Wild Advantages (instead of +1).',
        'Battlements give you advantages when you Quest (in addition to when you Battle).',
        'Gain 1 spirit for each battle card you spend no advantages on.',
        'When you Battle, gain all advantages in the treasure market.',
        'While on a battlement, you can Battle a foe on an adjacent space. (Terrain advantages use the space you are on.)',
      ],
    );
  });
  it('knows every condition', () => {
    const unknown = everyText
      .flatMap(advantagesIn)
      .filter((a) => !a.asks && !knowsCondition(a.when))
      .map((a) => a.sentence);
    expect(unknown).toEqual([]);
  });
  it('counts what a card gives beside something it asks for', () => {
    for (const t of TREASURES.filter((x) => x.advantage))
      expect(advantagesIn(cardText('treasures', t.name)).at(-1), t.name).toMatchObject({
        asks: false,
        count: t.advantage!.count,
        type: t.advantage!.type,
      });
    for (const c of COMPANION_CARDS.filter((x) => x.advantage?.startsWith('+')))
      expect(advantagesIn(cardText('companions', c.name)).at(-1)?.asks, c.name).toBe(false);
  });
  it('offers, and never counts, what must be paid for or remembered', () => {
    const asked = (list: Parameters<typeof cardText>[0], name: string) =>
      advantagesIn(cardText(list, name)).map((a) => [a.asks, a.count, a.type]);
    expect(asked('potions', "Potion of Fortune's Favor")).toEqual([[true, 1, 'Wild']]);
    expect(asked('treasures', 'Scroll of Burning Sands')).toEqual([[true, 4, 'Magic']]);
    // Paid for, and then one that always counts.
    expect(asked('companions', 'Grigor')).toEqual([
      [true, 1, 'Wild'],
      [false, 2, 'Melee'],
    ]);
  });
});

/** A game with one hero, and foes where they're wanted. */
function table(
  heroId: string,
  homeKingdom: 'north' | 'east' | 'south' | 'west',
  at: string,
  has: Partial<PlayerBoard>,
  more: Partial<GameConfig> = {},
) {
  const session = createNewGameSession({
    ...createDefaultConfig(),
    heroes: [{ heroId, homeKingdom }],
    ...more,
  });
  const source = new ManualBoardSource(new BoardStateController({ initial: session.board }));
  source.placeHero(heroId, at);
  const pb = { ...session.playerBoards[0], corruptions: [], ...has };
  return {
    source,
    session,
    pb,
    against: (foe: string, where = at) =>
      advantagesOf(session, source.getState(), pb, at, rivalFrom(foe, where)),
  };
}
const active = (hero: boolean[], kingdom: boolean): PlayerBoard['virtues'] => ({
  hero: hero.map((on, i) => ({ id: `hero-${i + 1}`, active: on })),
  kingdom: { id: 'kingdom', active: kingdom },
});

describe('counting them', () => {
  // Upper Ice Fangs: mountains, with a sanctuary. Frost Trolls: Melee and Humanoid.
  const warlord = () =>
    table('brutal-warlord', 'north', 'Upper Ice Fangs', {
      gear: ['Longswords', 'Dusky Cloaks'],
      treasures: ['Spear of Atish'],
      companions: ['Hakan'],
      potions: ["Potion of Fortune's Favor"],
      virtues: active([false, false, true], true),
    });

  it('adds up what suits the foe and the space', () => {
    const t = warlord().against('frost-trolls');
    // Baleful 1 Melee, Veteran 1, mountains 2, Longswords 1 Melee, Hakan 2 for the building.
    expect(t.total).toBe(7);
    expect(t.idle.map((g) => g.name).sort()).toEqual(['Dusky Cloaks', 'Spear of Atish']);
    expect(t.offers.map((o) => o.name).sort()).toEqual(["Potion of Fortune's Favor", 'Relentless']);
  });
  it('drops what the space gave once the building falls', () => {
    const w = warlord();
    w.source.addSkull('Upper Ice Fangs', 4);
    w.source.destroyBuilding('Upper Ice Fangs');
    expect(w.against('frost-trolls').total).toBe(5);
  });
  it('has no terrain in a wasteland', () => {
    const w = warlord();
    w.source.setSpaceMarker('Upper Ice Fangs', 'wasteland', true);
    expect(w.against('frost-trolls').counts.map((g) => g.name)).not.toContain(
      'Champion of the North',
    );
  });
  it('keeps to the limits', () => {
    const w = warlord();
    w.pb.corruptions = ['Cursed'];
    expect(w.against('frost-trolls').total).toBe(4);
    w.pb.corruptions = ['Disgraced'];
    // Only Longswords and Hakan are left.
    expect(w.against('frost-trolls').total).toBe(3);
    w.pb.corruptions = ['Pusillanimous'];
    // The sanctuary begins with 2 skulls.
    expect(w.against('frost-trolls').total).toBe(5);
    w.source.addSkull('Dayside', 1); // two spaces off: nothing to fear
    expect(w.against('frost-trolls').total).toBe(5);
    w.source.addSkull('Inner Kinghills', 1); // so is this
    expect(w.against('frost-trolls').total).toBe(5);
  });
  it('never passes ten', () => {
    const w = warlord();
    w.pb.companions = ['Hakan', 'Haraswa', 'Amani'];
    // 7, and 2 for the mountains, and 2 for the building again.
    const t = w.against('frost-trolls');
    expect(t.total).toBe(10);
    expect(t.limits.join()).toMatch(/^11, but/);
  });
  it('minds the guild whose kingdom it is', () => {
    const w = table(
      'brutal-warlord',
      'north',
      'Upper Ice Fangs',
      { gear: ['Longswords'], virtues: active([false, false, false], true) },
      { expansions: ['alliances'] },
    );
    const seats = w.session.guilds!.seats;
    const seatNorth = (id: 'druids-circle' | 'thieves-guild', rank: number) => {
      const was = seats[id].kingdom;
      for (const s of Object.values(seats)) if (s.kingdom === 'north') s.kingdom = was;
      Object.assign(seats[id], { kingdom: 'north', side: 'B', rank });
    };
    // Baleful, Veteran, mountains, Longswords.
    seatNorth('druids-circle', 3);
    expect(w.against('frost-trolls').total).toBe(5);
    seatNorth('druids-circle', 1);
    expect(w.against('frost-trolls').total).toBe(3);
    seatNorth('druids-circle', 2);
    expect(w.against('frost-trolls').total).toBe(3);
    seatNorth('druids-circle', 4);
    expect(w.against('frost-trolls').total).toBe(5); // every terrain, mountains among them; rank 3's grasslands are gone
    seatNorth('thieves-guild', 4);
    expect(w.against('frost-trolls').total).toBe(6);
  });
});

describe('every condition', () => {
  const only = (more: Partial<PlayerBoard> = {}): Partial<PlayerBoard> => ({
    gear: [],
    treasures: [],
    companions: [],
    potions: [],
    virtues: active([false, false, false], false),
    ...more,
  });
  type Case = [
    when: string,
    hero: string,
    has: Partial<PlayerBoard>,
    holds: [string, number],
    fails: string,
  ];
  // Where the space alone decides. The numbers and neighbours are off the board and the cards.
  const PLACED: Case[] = [
    ['in hills', 'spymaster', only({ virtues: active([], true) }), ['Bone Hills', 2], 'Archmont'],
    ['in forests', 'spymaster', only({ companions: ['Burgoyn'] }), ['Muted Forest', 2], 'Dayside'],
    ['in grasslands', 'spymaster', only({ companions: ['Miras'] }), ['Archmont', 2], 'Dayside'],
    [
      'in lakes',
      'spymaster',
      only({ treasures: ['Amulet of the Marid'] }),
      ['Fivepint', 2],
      'Archmont',
    ],
    ['in mountains', 'spymaster', only({ companions: ['Haraswa'] }), ['Irontops', 2], 'Archmont'],
    ['in your champion terrain', 'jocular-druid', only(), ['Bone Hills', 1], 'Archmont'],
    // Archmont has no river and no lake beside it; the Decaying Wilds touch Dragontooth Lake.
    [
      'when you Battle on or adjacent to a river or lake space',
      'grizzled-mariner',
      only(),
      ['The Decaying Wilds', 1],
      'Archmont',
    ],
    [
      'on spaces with buildings',
      'spymaster',
      only({ companions: ['Amani'] }),
      ['Dayside', 2],
      'Fivepint',
    ],
    [
      'on spaces without buildings',
      'spymaster',
      only({ companions: ['Ruska'] }),
      ['Fivepint', 1],
      'Dayside',
    ],
    [
      'if you are on or adjacent to a Bazaar',
      'spymaster',
      only({ treasures: ['Everfilled Chest'] }),
      ['Bone Hills', 1],
      'Archmont',
    ],
    [
      'outside your home kingdom',
      'spymaster',
      only({ companions: ['Oola'] }),
      ['Dayside', 1],
      'Bone Hills',
    ],
  ];
  const got = (t: ReturnType<ReturnType<typeof table>['against']>, when: string) =>
    t.counts.find((g) => g.when === when)?.count ?? 0;

  it.each(PLACED)('%s', (when, hero, has, [here, n], elsewhere) => {
    // Hills are the east's champion terrain.
    const home = when === 'outside your home kingdom' ? 'south' : 'east';
    expect(got(table(hero, home, here, has).against('dragons'), when)).toBe(n);
    expect(got(table(hero, home, elsewhere, has).against('dragons'), when)).toBe(0);
  });

  it('skulls on the buildings around', () => {
    // Around Green Bridge: Dayside's bazaar, the citadel, and the sanctuary, which begins with skulls.
    const on = (hero: string, tile: number) => {
      const w = table(
        hero,
        'south',
        'Green Bridge',
        only({
          virtues: active(
            [0, 1, 2].map((i) => i === tile),
            false,
          ),
        }),
      );
      w.source.addSkull('Dayside', 2);
      return w.against('dragons');
    };
    const [some, none] = ['', 'no '].map(
      (no) => `for each building with ${no}skulls on or adjacent to your space`,
    );
    expect(got(on('haunted-recluse', 0), some)).toBe(2);
    expect(got(on('orphaned-scion', 2), none)).toBe(1);
  });
  it('corruptions, treasures and virtues', () => {
    const n = (when: string, hero: string, has: Partial<PlayerBoard>) =>
      got(table(hero, 'north', 'Archmont', only(has)).against('dragons'), when);
    const woes = 'for each corruption you have';
    const aegis = { virtues: active([true, false, false], false) };
    expect(n(woes, 'undaunted-aegis', { ...aegis, corruptions: ['Hesitant', 'Obsessed'] })).toBe(2);
    expect(n(woes, 'undaunted-aegis', aegis)).toBe(0);
    const any = 'if you have any corruptions';
    expect(n(any, 'spymaster', { companions: ['Lukas'], corruptions: ['Hesitant'] })).toBe(2);
    expect(n(any, 'spymaster', { companions: ['Lukas'] })).toBe(0);
    const other = 'for each other treasure you have';
    const more = ['Crystal Blade', 'Spear of Atish', 'Everfilled Chest'];
    expect(n(other, 'spymaster', { treasures: more })).toBe(2);
    expect(n(other, 'spymaster', { treasures: ['Crystal Blade'] })).toBe(0);
    // Two printed and the champion's are the first three.
    const fourth = 'for each virtue you have after your first three';
    const sanzhar = (hero: boolean[]) => ({
      companions: ['Sanzhar'],
      virtues: active(hero, true),
    });
    expect(n(fourth, 'brutal-warlord', sanzhar([true, true, false]))).toBe(2);
    expect(n(fourth, 'brutal-warlord', sanzhar([false, false, false]))).toBe(0);
  });
  it('who is fought', () => {
    const w = table('spymaster', 'south', 'Archmont', only({ companions: ['Yana'] }));
    expect(got(w.against('gravemaw'), 'vs. the adversary')).toBe(2);
    expect(got(w.against('dragons'), 'vs. the adversary')).toBe(0);
    w.pb.questItems = ['Dragon Scales'];
    expect(got(w.against('dragons'), 'against level 4 foes')).toBe(2);
    expect(got(w.against('frost-trolls'), 'against level 4 foes')).toBe(0);
    const q = table('relentless-warden', 'south', 'Archmont', only());
    expect(got(q.against('dragons'), 'vs. your quarry')).toBe(0);
    q.source.setSpaceMarker('Archmont', 'quarry', true);
    expect(got(q.against('dragons'), 'vs. your quarry')).toBe(1);
  });
  it('tokens, Monuments and guilds', () => {
    const w = table(
      'spymaster',
      'south',
      'Upper Ice Fangs',
      only({
        treasures: [
          'Grim Whisper',
          "Archwright's Sledge",
          'Vestments of the Emissary',
          'Standard of the Scouts',
        ],
      }),
      { expansions: ['alliances'] },
    );
    const seats = w.session.guilds!.seats;
    const other = Object.values(seats).find((s) => s.kingdom === 'north')!;
    [other.kingdom, seats['arcane-scouts'].kingdom] = [seats['arcane-scouts'].kingdom, 'north'];
    Object.assign(seats['arcane-scouts'], { side: 'A', rank: 1 });
    const now = () =>
      [
        'when you Battle in a wasteland',
        'in kingdoms with a completed monument',
        'if the guild in your current kingdom is rank 2 or higher',
        'in the kingdom with the Arcane Scouts',
      ].map((when) => got(w.against('dragons'), when));
    expect(now()).toEqual([0, 0, 0, 1]);
    w.source.setSpaceMarker('Upper Ice Fangs', 'wasteland', true);
    w.source.setMonument('Radiant Mountains', 'argent-oak');
    seats['arcane-scouts'].rank = 2;
    expect(now()).toEqual([2, 1, 1, 1]);
    seats['arcane-scouts'].kingdom = 'south';
    expect(now()[3]).toBe(0);
  });
  it('a battlement, and the virtue that doubles it', () => {
    const token = (hero: string, on: boolean) => {
      const w = table(hero, 'south', 'Archmont', only());
      w.source.setSpaceMarker('Archmont', 'battlement', on);
      return w.against('dragons').counts.find((g) => g.name === 'Battlement')?.count ?? 0;
    };
    expect(token('spymaster', false)).toBe(0);
    expect(token('spymaster', true)).toBe(1);
    expect(token('archwright', true)).toBe(2);
  });
  it("another hero's tile, in place of one's own", () => {
    const w = table('spymaster', 'south', 'Green Bridge', only());
    w.pb.virtues.hero[0] = {
      id: 'hero-1',
      active: true,
      from: { heroId: 'orphaned-scion', tile: 2 },
    };
    expect(
      got(w.against('dragons'), 'for each building with no skulls on or adjacent to your space'),
    ).toBe(2);
  });
  it("the hero's own space, for a foe next door", () => {
    const w = table(
      'brutal-warlord',
      'north',
      'Upper Ice Fangs',
      only({ treasures: ['Oakstone Bow'], virtues: active([], true) }),
    );
    w.source.placeFoe('a', 'dragons', 'Green Bridge');
    const [r] = rivalsOf(w.source.getState(), w.pb, 'Upper Ice Fangs');
    expect(r.location).toBe('Green Bridge');
    expect(got(w.against('dragons', 'Green Bridge'), 'in mountains')).toBe(2);
  });
  it('offers nothing more at the limit', () => {
    const w = table(
      'brutal-warlord',
      'north',
      'Upper Ice Fangs',
      only({ companions: ['Hakan'], potions: ["Potion of Fortune's Favor"] }),
    );
    const potion = () => w.against('frost-trolls').offers.map((o) => o.name);
    expect(potion()).toEqual(["Potion of Fortune's Favor"]);
    w.pb.corruptions = ['Cursed'];
    expect(w.against('frost-trolls').total).toBe(4);
    expect(potion()).toEqual([]);
  });
});

describe('what a review found', () => {
  const bare: Partial<PlayerBoard> = { gear: [], treasures: [], companions: [], potions: [] };
  const seat = (
    w: ReturnType<typeof table>,
    id: 'druids-circle' | 'arcane-scouts',
    rank: number,
  ) => {
    const seats = w.session.guilds!.seats;
    const here = Object.values(seats).find((s) => s.kingdom === 'south')!;
    [here.kingdom, seats[id].kingdom] = [seats[id].kingdom, 'south'];
    Object.assign(seats[id], { side: 'B', rank });
  };
  const alliances: Partial<GameConfig> = { expansions: ['alliances'] };

  it('a blade in the market counts what is held, and not itself', () => {
    const inventor = HEROES.find((h) =>
      heroSheet(h.id, 'south').printed.some((v) => /treasure market/.test(v.ability)),
    )!.id;
    const blade = (treasures: string[]) => {
      const w = table(inventor, 'south', 'Archmont', { ...bare, treasures });
      w.session.decks.treasures.market = ['Crystal Blade'];
      return w.against('dragons').counts.find((g) => /Blade/.test(g.name))?.count ?? 0;
    };
    expect(blade([])).toBe(0);
    expect(blade(['Everfilled Chest', 'Spear of Atish'])).toBe(2);
  });
  it('a guild makes every space a lake, or none', () => {
    const river = (at: string, rank: number) => {
      const w = table('grizzled-mariner', 'south', at, bare, alliances);
      seat(w, 'druids-circle', rank);
      return w.against('dragons').counts.some((g) => /river or lake/.test(g.when ?? ''));
    };
    expect(river('Archmont', 4)).toBe(true);
    expect(river('Archmont', 1)).toBe(false);
  });
  it('a foe that can’t be battled is worth nothing', () => {
    const w = table('brutal-warlord', 'north', 'Upper Ice Fangs', { corruptions: ['Vain'] });
    expect(w.against('oreks').total).toBe(0);
    expect(w.against('frost-trolls').total).toBeGreaterThan(0);
  });
  it('offers nothing that a corruption or a guild forbids spending', () => {
    const offers = (has: Partial<PlayerBoard>, rank = 0) => {
      const w = table('spymaster', 'south', 'Archmont', { ...bare, ...has }, alliances);
      if (rank) seat(w, 'arcane-scouts', rank);
      return w.against('dragons').offers.map((o) => o.name);
    };
    const zaida = { companions: ['Zaida'], treasures: ['Spear of Atish'] };
    expect(offers(zaida)).toEqual(['Zaida']);
    expect(offers({ ...zaida, corruptions: ['Obsessed'] })).toEqual([]);
    const potion = { potions: ["Potion of Fortune's Favor"] };
    expect(offers(potion, 3)).toHaveLength(1);
    expect(offers(potion, 1)).toEqual([]);
  });
  it('offers a scroll that replaces the rest only when it gives more', () => {
    const w = table('brutal-warlord', 'north', 'Upper Ice Fangs', {
      ...bare,
      treasures: ["Azkol's Scroll"],
    });
    const scroll = () => w.against('dragons').offers.some((o) => o.name === "Azkol's Scroll");
    expect(scroll()).toBe(true);
    // Under the limit, yet more than the scroll's 6.
    w.pb.companions = ['Hakan', 'Haraswa'];
    // Those two, the mountains, Baleful (dragons are Melee) and Veteran: 2, 2, 2, 1 and 1.
    expect(w.against('dragons').total).toBe(8);
    expect(scroll()).toBe(false);
  });
});

describe('cards that change what another gives', () => {
  const bare: Partial<PlayerBoard> = { gear: [], treasures: [], companions: [], potions: [] };
  const luck = "Potion of Fortune's Favor";
  it('Crafty doubles the number on a potion', () => {
    const tile = heroSheet('relic-hunter', 'south').tiles.findIndex((v) => v.name === 'Crafty');
    const text = (on: boolean) =>
      table('relic-hunter', 'south', 'Archmont', {
        ...bare,
        potions: [luck],
        virtues: active(
          [0, 1, 2].map((i) => on && i === tile),
          false,
        ),
      }).against('dragons').offers[0].text;
    expect(text(false)).toMatch(/\+1 Wild Advantage$/);
    expect(text(true)).toMatch(/\+2 Wild Advantages/);
  });
  it('offers only what suits the foe, and is for battles', () => {
    const w = table('spymaster', 'south', 'Archmont', {
      ...bare,
      treasures: ['Scroll of Burning Sands', 'Scroll of the Great Serpent'],
      questItems: ["Tomas's Map"],
    });
    // Dragons are Melee and Beast; Burning Sands is Magic, and the Map is for dungeons.
    expect(w.against('dragons').offers.map((o) => o.name)).toEqual(['Scroll of the Great Serpent']);
  });
  it('Obsessed stops spending items, not spirit', () => {
    const w = table('spymaster', 'south', 'Archmont', {
      ...bare,
      potions: [luck],
      questItems: ['Fulminating Silver'],
      spirit: 3,
      corruptions: ['Obsessed'],
    });
    expect(w.against('dragons').offers.map((o) => o.name)).toEqual(['Fulminating Silver']);
  });
  it('Brazen allows only the highest level foe', () => {
    const w = table('brutal-warlord', 'north', 'Upper Ice Fangs', { corruptions: ['Brazen'] });
    w.source.placeFoe('a', 'frost-trolls', 'Upper Ice Fangs');
    expect(w.against('frost-trolls').total).toBeGreaterThan(0);
    expect(w.against('frost-trolls').limits).toEqual([]);
    w.source.placeFoe('b', 'dragons', 'Bone Hills');
    expect(w.against('frost-trolls').total).toBe(0);
    expect(w.against('dragons', 'Bone Hills').total).toBeGreaterThan(0);
  });
  it('the Ewer offers other heroes’ potions', () => {
    const w = table('spymaster', 'south', 'Archmont', { ...bare });
    w.session.playerBoards.push({
      ...w.session.playerBoards[0],
      heroId: 'brutal-warlord',
      potions: [luck],
    });
    expect(w.against('dragons').offers).toEqual([]);
    w.pb.treasures = ['Ewer of the Silent Child'];
    expect(w.against('dragons').offers.map((o) => o.name)).toEqual([`${luck}, Brutal Warlord’s`]);
  });
  it('the Jocular Druid can change the terrain, but not of a wasteland', () => {
    const w = table('jocular-druid', 'south', 'Archmont', bare);
    const banner = () => w.against('dragons').offers.some((o) => o.name === 'Banner action');
    expect(banner()).toBe(true);
    w.pb.corruptions = ['Crestfallen'];
    expect(banner()).toBe(false);
    w.pb.corruptions = [];
    w.source.setSpaceMarker('Archmont', 'wasteland', true);
    expect(banner()).toBe(false);
    // In the desert, the south's champion has it all already.
    const there = table('jocular-druid', 'south', "Azkol's Bane", bare);
    expect(there.against('dragons').offers).toEqual([]);
  });
  it('the Arcane Scouts allow one potion a turn', () => {
    const w = table(
      'spymaster',
      'south',
      'Archmont',
      { ...bare, potions: [luck] },
      {
        expansions: ['alliances'],
      },
    );
    const seats = w.session.guilds!.seats;
    const here = Object.values(seats).find((s) => s.kingdom === 'south')!;
    [here.kingdom, seats['arcane-scouts'].kingdom] = [seats['arcane-scouts'].kingdom, 'south'];
    Object.assign(seats['arcane-scouts'], { side: 'B', rank: 2 });
    expect(w.against('dragons').notes.join()).toMatch(/1 potion/);
    Object.assign(seats['arcane-scouts'], { rank: 3 });
    expect(w.against('dragons').notes).toEqual([]);
  });
  it('a quarry next door has its own sun, though the same kind of foe is here', () => {
    const w = table('relentless-warden', 'south', 'Archmont', {
      ...bare,
      treasures: ['Oakstone Bow'],
    });
    w.source.placeFoe('a', 'dragons', 'Archmont');
    w.source.placeFoe('b', 'dragons', 'Bone Hills');
    const where = () => rivalsOf(w.source.getState(), w.pb, 'Archmont').map((r) => r.location);
    expect(where()).toEqual(['Archmont']);
    w.source.setSpaceMarker('Bone Hills', 'quarry', true);
    expect(where()).toEqual(['Archmont', 'Bone Hills']);
  });
});

describe('who can be fought', () => {
  it('is whoever shares the space, and next door with the right card', () => {
    const w = table('spymaster', 'south', 'The Emerald Expanse', { treasures: [] });
    w.source.placeFoe('a', 'dragons', 'The Emerald Expanse');
    w.source.placeFoe('b', 'dragons', 'The Emerald Expanse');
    w.source.placeFoe('c', 'oreks', 'Bone Hills');
    const ids = () => rivalsOf(w.source.getState(), w.pb, 'The Emerald Expanse').map((r) => r.id);
    expect(ids()).toEqual(['dragons']);
    w.pb.treasures = ['Oakstone Bow'];
    expect(ids()).toEqual(['dragons', 'oreks']);
  });
});
