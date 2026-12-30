/**
 * dungeons.ts — the six dungeon types, every room card observed in them, and the maps they
 * are laid out on.
 *
 * Rooms are drawn at random and CAN repeat within a single delve, so each dungeon's room list
 * is a POOL — the source spreadsheet records every room seen across many plays (see
 * `docs/spreadsheet-import.md`). Where the rooms sit is `DUNGEON_LAYOUTS`, at the end. 12 rooms plus an entrance per type is
 * believed to be the real size, but it is not confirmed.
 */
import type { AdvantageType } from './advantages';

/** The six dungeon types printed on the dungeon side of the board. */
export type DungeonType = 'cave' | 'encampment' | 'fortress' | 'ruins' | 'shrine' | 'tomb';

/** A dungeon room card: the entrance flavour text, or one of the encounter rooms. */
export interface DungeonRoom {
  /** Stable, unique kebab-case id, prefixed by dungeon type (e.g. `'cave-jaryx-lair'`). */
  id: string;
  /** Display name as printed ('Entrance' for the entrance card). */
  name: string;
  /** Which dungeon this room belongs to. */
  dungeonType: DungeonType;
  /** `'entrance'` rows carry flavour text in `initial` and have no `upgraded` state. */
  kind: 'entrance' | 'room';
  /** Rules text in the room's initial (un-upgraded) state. */
  initial: string;
  /**
   * Rules text once the room is upgraded. Absent for entrances. Rooms upgrade through
   * play, and the companion Berat upgrades a random selection of rooms automatically.
   */
  upgraded?: string;
  /** Set where the source row is incomplete — see the `sourceNote` for why. */
  needsReview?: boolean;
  /** Why this row is incomplete or uncertain. */
  sourceNote?: string;
}

/**
 * Dungeon type → the single advantage type that may be spent inside it.
 *
 * This is a printed rule, not a theme: the dungeon token shows its type, and once you
 * enter you can only spend advantages of that one type.
 */
export const DUNGEON_ADVANTAGE: Readonly<Record<DungeonType, AdvantageType>> = Object.freeze({
  cave: 'Beast',
  encampment: 'Humanoid',
  fortress: 'Melee',
  ruins: 'Stealth',
  shrine: 'Magic',
  tomb: 'Undead',
});

/** The Cave room pool: 1 entrance + 12 encounter rooms. */
export const CAVE_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'cave-entrance',
    name: 'Entrance',
    dungeonType: 'cave',
    kind: 'entrance',
    initial: 'A dank wind whistles, growing louder as you enter the gloom.',
  },
  {
    id: 'cave-craggy-crevasse',
    name: 'Craggy Crevasse',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 5 warriors.',
    upgraded: 'Lose 1 warrior.',
  },
  {
    id: 'cave-crimson-bat-cave',
    name: 'Crimson Bat Cave',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 6 warriors and 1 spirit.',
    upgraded: 'Lose 2 warriors.',
  },
  {
    id: 'cave-jaryx-lair',
    name: 'Jaryx Lair',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 9 warriors or 2 gear.',
    upgraded: 'Gain 5 warriors.',
  },
  {
    id: 'cave-moonbound-centipedes',
    name: 'Moonbound Centipedes',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 potion.',
  },
  {
    id: 'cave-murky-crevasse',
    name: 'Murky Crevasse',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 12 warriors unless you have dusky cloaks.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'cave-noxious-spores',
    name: 'Noxious Spores',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 1 spirit and 1 warrior.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'cave-pack-of-wild-rangos',
    name: 'Pack of Wild Rangos',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 12 warriors unless you have longswords.',
    upgraded: 'Gain 3 warriors.',
  },
  {
    id: 'cave-tight-passageways',
    name: 'Tight Passageways',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 2 spirit and 2 warriors.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'cave-treasure-hunter',
    name: 'Treasure Hunter',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 1 item.',
    upgraded: 'Gain the top card of the treasure deck.',
  },
  {
    id: 'cave-underground-river',
    name: 'Underground River',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'cave-unstable-cavern',
    name: 'Unstable Cavern',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 warrior.',
  },
  {
    id: 'cave-widowmade-serpent',
    name: 'Widowmade Serpent',
    dungeonType: 'cave',
    kind: 'room',
    initial: 'Lose 6 warriors or 2 potions.',
    upgraded: 'Gain 2 potions.',
  },
];

/** The Encampment room pool: 1 entrance + 12 encounter rooms. */
export const ENCAMPMENT_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'encampment-entrance',
    name: 'Entrance',
    dungeonType: 'encampment',
    kind: 'entrance',
    initial:
      'You can hear rowdy song and the clang of metal through the walls of the roughly built structures surrounding the campfires.',
  },
  {
    id: 'encampment-barracks',
    name: 'Barracks',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Lose 1 warrior.',
  },
  {
    id: 'encampment-brig',
    name: 'Brig',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Gain 1 warrior.',
  },
  {
    id: 'encampment-deep-well',
    name: 'Deep Well',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'No losses.',
    upgraded: 'Gain 1 spirit and 1 potion.',
  },
  {
    id: 'encampment-dusty-pathway',
    name: 'Dusty Pathway',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 1 gear.',
    upgraded: 'No losses.',
  },
  {
    id: 'encampment-galley',
    name: 'Galley',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 1 spirit and 3 warriors.',
    upgraded: 'No losses.',
  },
  {
    id: 'encampment-garrisoned-soldiers',
    name: 'Garrisoned Soldiers',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 9 warriors.',
    upgraded: 'Gain 4 warriors.',
  },
  {
    id: 'encampment-lookout-tower',
    name: 'Lookout Tower',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'No losses.',
    upgraded: 'Gain the top card of the treasure deck.',
  },
  {
    id: 'encampment-open-field',
    name: 'Open Field',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 5 warriors and 1 spirit.',
    upgraded: 'No losses.',
  },
  {
    id: 'encampment-quartermasters-tent',
    name: "Quartermaster's Tent",
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 5 warriors.',
    upgraded: 'No losses.',
  },
  {
    id: 'encampment-spiked-barricade',
    name: 'Spiked Barricade',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Lose 2 warriors.',
  },
  {
    id: 'encampment-training-grounds',
    name: 'Training Grounds',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'You may gain 1 gear.',
  },
  {
    id: 'encampment-weapon-racks',
    name: 'Weapon Racks',
    dungeonType: 'encampment',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'You may gain 1 gear.',
  },
];

/** The Fortress room pool: 1 entrance + 12 encounter rooms. */
export const FORTRESS_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'fortress-entrance',
    name: 'Entrance',
    dungeonType: 'fortress',
    kind: 'entrance',
    initial: 'A rhythmic din echoes through the halls of this imposing structure.',
  },
  {
    id: 'fortress-armory',
    name: 'Armory',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 3 warriors.',
    upgraded: 'You may gain 1 leather armor gear card.',
  },
  {
    id: 'fortress-barracks',
    name: 'Barracks',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 gear.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'fortress-captains-quarters',
    name: "Captain's Quarters",
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 2 spirit and 1 warrior.',
    upgraded: 'Gain the top card of the treasure deck.',
  },
  {
    id: 'fortress-chapel',
    name: 'Chapel',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 spirit.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'fortress-gaol',
    name: 'Gaol',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 spirit and 1 warrior.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'fortress-gatehouse',
    name: 'Gatehouse',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 8 warriors unless you have 4 virtues.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'fortress-infirmary',
    name: 'Infirmary',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 potion.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'fortress-latrine',
    name: 'Latrine',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 potion.',
    upgraded: 'No effect.',
  },
  {
    id: 'fortress-map-room',
    name: 'Map Room',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 1 gear.',
    upgraded: 'You may gain 1 trusted maps gear card.',
  },
  {
    id: 'fortress-smithy',
    name: 'Smithy',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'Lose 2 items.',
    upgraded: 'You may gain 1 Longswords gear card.',
  },
  {
    id: 'fortress-training-hall',
    name: 'Training Hall',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'You may gain 1 leather armor gear card.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'fortress-watchtower',
    name: 'Watchtower',
    dungeonType: 'fortress',
    kind: 'room',
    initial: 'No losses.',
    upgraded: 'Move a foe in your current kingdom up to 2 spaces.',
  },
];

/** The Ruins room pool: 1 entrance + 12 encounter rooms. */
export const RUINS_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'ruins-entrance',
    name: 'Entrance',
    dungeonType: 'ruins',
    kind: 'entrance',
    initial: 'Loose rock crunches under your feet and dust chokes your lungs.',
  },
  {
    id: 'ruins-alchemical-storeroom',
    name: 'Alchemical Storeroom',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 2 warriors.',
    upgraded: 'Gain 2 potions.',
  },
  {
    id: 'ruins-antechamber',
    name: 'Antechamber',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'ruins-fighting-pits',
    name: 'Fighting Pits',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'No losses.',
  },
  {
    id: 'ruins-guarded-greathall',
    name: 'Guarded Greathall',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 7 warriors.',
    upgraded: 'Lose 1 warrior.',
  },
  {
    id: 'ruins-haunted-dormitory',
    name: 'Haunted Dormitory',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 warrior.',
  },
  {
    id: 'ruins-mysterious-pool',
    name: 'Mysterious Pool',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 4 warriors.',
    upgraded: 'Spend 1 potion to gain 4 spirit.',
  },
  {
    id: 'ruins-obstructed-passageway',
    name: 'Obstructed Passageway',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 5 warriors.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'ruins-overgrown-atrium',
    name: 'Overgrown Atrium',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 8 warriors if you do not have longswords.',
    upgraded: 'Lose 2 warriors.',
  },
  {
    id: 'ruins-rotting-larder',
    name: 'Rotting Larder',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 2 spirit and 5 warriors.',
    upgraded: 'Lose 1 spirit.',
  },
  {
    id: 'ruins-scriptorium',
    name: 'Scriptorium',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lost 1 spirit and 2 warriors.',
    upgraded: 'Spend 1 gear to gain the top card of the treasure deck.',
  },
  {
    id: 'ruins-stargazing-chamber',
    name: 'Stargazing Chamber',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 6 warriors.',
  },
  {
    id: 'ruins-warded-vault',
    name: 'Warded Vault',
    dungeonType: 'ruins',
    kind: 'room',
    initial: 'Lost 5 warriors.',
    upgraded: 'Gain 1 spirit.',
  },
];

/** The Shrine room pool: 1 entrance + 12 encounter rooms. */
export const SHRINE_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'shrine-entrance',
    name: 'Entrance',
    dungeonType: 'shrine',
    kind: 'entrance',
    initial: 'The hairs on your arms and neck stand up as the whole place is suffused with energy.',
  },
  {
    id: 'shrine-casting-hall',
    name: 'Casting Hall',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'shrine-chamber-of-gongs',
    name: 'Chamber of Gongs',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 2 spirit unless you have brass talismans.',
    upgraded: 'Gain 1 spirit if you have brass talismans.',
  },
  {
    id: 'shrine-dark-ritual-room',
    name: 'Dark Ritual Room',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 2 spirit and 6 warriors.',
    upgraded: 'No losses.',
  },
  {
    id: 'shrine-grotto-of-whispers',
    name: 'Grotto of Whispers',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 1 spirit unless you have brass talismans.',
    upgraded: 'Gain 5 warriors.',
  },
  {
    id: 'shrine-hall-of-echoes',
    name: 'Hall of Echoes',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 5 warriors.',
    upgraded: 'Gain 5 warriors.',
  },
  {
    id: 'shrine-lunar-observatory',
    name: 'Lunar Observatory',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Gain 2 potions.',
  },
  {
    id: 'shrine-overgrown-garden',
    name: 'Overgrown Garden',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 1 gear and 3 warriors.',
    upgraded: 'No losses.',
  },
  {
    id: 'shrine-sacred-menagerie',
    name: 'Sacred Menagerie',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 2 spirit or 2 items.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'shrine-secret-altar',
    name: 'Secret Altar',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 7 warriors.',
    upgraded: 'Lose 1 spirit.',
  },
  {
    id: 'shrine-shaded-reliquary',
    name: 'Shaded Reliquary',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 2 spirit and 3 warriors.',
    upgraded: 'Lose 3 warriors.',
  },
  {
    id: 'shrine-sleeping-cells',
    name: 'Sleeping Cells',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'You may gain 1 gear.',
  },
  {
    id: 'shrine-reflecting-pools',
    name: 'Reflecting Pools',
    dungeonType: 'shrine',
    kind: 'room',
    initial: 'Lose 1 potion and 1 warrior.',
    upgraded: 'Gain 1 potion.',
  },
];

/** The Tomb room pool: 1 entrance + 12 encounter rooms. */
export const TOMB_ROOMS: readonly DungeonRoom[] = [
  {
    id: 'tomb-entrance',
    name: 'Entrance',
    dungeonType: 'tomb',
    kind: 'entrance',
    initial:
      'The chamber is musty and stale, a layer of dust confirms that no one has set foot here in ages.',
  },
  {
    id: 'tomb-ceremonial-ossuary',
    name: 'Ceremonial Ossuary',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 8 warriors.',
    upgraded: 'Gain 1 spirit and 1 warrior.',
  },
  {
    id: 'tomb-corrupted-shrine',
    name: 'Corrupted Shrine',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 1 spirit and 1 warrior.',
    upgraded: 'You may gain 1 spirit and 1 blessed sceptres gear card.',
  },
  {
    id: 'tomb-embalming-chamber',
    name: 'Embalming Chamber',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 1 spirit and 2 warriors.',
    upgraded: 'Gain 1 potion.',
  },
  {
    id: 'tomb-foreboding-sigils',
    name: 'Foreboding Sigils',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'tomb-offering-table',
    name: 'Offering Table',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 2 potions and 2 warriors.',
    upgraded: 'Gain 2 potions.',
  },
  {
    id: 'tomb-ominous-warning',
    name: 'Ominous Warning',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 5 warriors.',
    upgraded: 'Gain 2 warriors.',
  },
  {
    id: 'tomb-empty-sepulchre',
    name: 'Empty Sepulchre',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 warrior.',
  },
  {
    id: 'tomb-ritual-circle',
    name: 'Ritual Circle',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 2 spirit and 3 warriors.',
    upgraded: 'Gain 2 spirit.',
  },
  {
    id: 'tomb-shattered-sarcophagi',
    name: 'Shattered Sarcophagi',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 2 spirit and 2 warriors.',
    upgraded: 'Spend 1 spirit to gain the top card of the treasure deck.',
  },
  {
    id: 'tomb-the-final-guardian',
    name: 'The Final Guardian',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 5 warriors and 1 spirit.',
    upgraded: 'Gain 2 spirit.',
  },
  {
    id: 'tomb-the-shambling-reborn',
    name: 'The Shambling Reborn',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 6 warriors.',
    upgraded: 'Gain 1 spirit.',
  },
  {
    id: 'tomb-voracious-beetles',
    name: 'Voracious Beetles',
    dungeonType: 'tomb',
    kind: 'room',
    initial: 'Lose 4 warriors.',
    upgraded: 'Gain 2 warriors.',
  },
];

/** Every dungeon room across all six types (78 entries). */
export const DUNGEON_ROOMS: readonly DungeonRoom[] = [
  ...CAVE_ROOMS,
  ...ENCAMPMENT_ROOMS,
  ...FORTRESS_ROOMS,
  ...RUINS_ROOMS,
  ...SHRINE_ROOMS,
  ...TOMB_ROOMS,
];

/** Every dungeon room keyed by its stable `id`. */
export const DUNGEON_ROOM_BY_ID: Readonly<Record<string, DungeonRoom>> = Object.freeze(
  DUNGEON_ROOMS.reduce<Record<string, DungeonRoom>>((acc, room) => {
    acc[room.id] = room;
    return acc;
  }, {}),
);

/** One room's place on a dungeon map. */
export interface DungeonLayoutRoom {
  /** Column on the map's 5×5 grid, 0 at the left. */
  col: number;
  /** Row on the grid, 0 at the top. */
  row: number;
  /** Set where the entrance or the exit can be; the app draws one of each, never the same room. */
  end?: true;
  /** Its place on the map's picture: left, top, width and height, as fractions of the picture. */
  box: readonly [left: number, top: number, width: number, height: number];
}

/** The shape of one dungeon map. Which card each room holds is drawn at random. */
export interface DungeonLayout {
  /** Stable id, `<dungeonType>-<1|2|3>`; the map's picture has the same name. */
  id: string;
  name: string;
  dungeonType: DungeonType;
  rooms: readonly DungeonLayoutRoom[];
}

/**
 * The 18 maps the official app draws dungeons on, three for each type.
 *
 * Rooms that share an edge on the grid are connected. The grid says how rooms join, and `box`
 * where they are painted: Fortress 2, for one, draws (2, 4) beside (2, 3), not below it. In play the app may mirror a map either way. Caravans and other special dungeons have
 * maps of their own, not listed here.
 */
export const DUNGEON_LAYOUTS: readonly DungeonLayout[] = [
  {
    id: 'cave-1',
    name: 'Cave 1',
    dungeonType: 'cave',
    rooms: [
      { col: 0, row: 0, end: true, box: [0.002, 0.036, 0.233, 0.288] },
      { col: 1, row: 0, box: [0.294, 0.021, 0.233, 0.288] },
      { col: 1, row: 1, box: [0.208, 0.356, 0.277, 0.303] },
      { col: 1, row: 2, box: [0.212, 0.717, 0.259, 0.28] },
      { col: 2, row: 0, end: true, box: [0.634, 0.036, 0.215, 0.306] },
      { col: 2, row: 2, box: [0.472, 0.415, 0.27, 0.303] },
      { col: 2, row: 3, box: [0.544, 0.755, 0.213, 0.227] },
      { col: 3, row: 2, end: true, box: [0.814, 0.317, 0.175, 0.395] },
    ],
  },
  {
    id: 'cave-2',
    name: 'Cave 2',
    dungeonType: 'cave',
    rooms: [
      { col: 1, row: 0, end: true, box: [0.112, 0.0, 0.147, 0.2] },
      { col: 1, row: 1, box: [0.111, 0.208, 0.156, 0.211] },
      { col: 1, row: 3, box: [0.099, 0.667, 0.231, 0.302] },
      { col: 2, row: 1, box: [0.379, 0.07, 0.14, 0.186] },
      { col: 2, row: 2, box: [0.352, 0.282, 0.198, 0.248] },
      { col: 2, row: 3, end: true, box: [0.337, 0.542, 0.224, 0.27] },
      { col: 2, row: 4, box: [0.404, 0.812, 0.183, 0.188] },
      { col: 3, row: 2, box: [0.566, 0.22, 0.181, 0.352] },
      { col: 4, row: 2, end: true, box: [0.764, 0.174, 0.162, 0.427] },
    ],
  },
  {
    id: 'cave-3',
    name: 'Cave 3',
    dungeonType: 'cave',
    rooms: [
      { col: 0, row: 0, box: [0.118, 0.029, 0.219, 0.324] },
      { col: 0, row: 2, end: true, box: [0.109, 0.414, 0.228, 0.476] },
      { col: 1, row: 0, end: true, box: [0.373, 0.009, 0.236, 0.33] },
      { col: 1, row: 1, box: [0.346, 0.339, 0.308, 0.258] },
      { col: 1, row: 2, box: [0.393, 0.598, 0.271, 0.22] },
      { col: 1, row: 3, box: [0.48, 0.817, 0.166, 0.183] },
      { col: 2, row: 0, box: [0.653, 0.029, 0.206, 0.4] },
      { col: 2, row: 2, end: true, box: [0.673, 0.455, 0.248, 0.35] },
    ],
  },
  {
    id: 'encampment-1',
    name: 'Encampment 1',
    dungeonType: 'encampment',
    rooms: [
      { col: 1, row: 0, end: true, box: [0.1, 0.03, 0.206, 0.241] },
      { col: 1, row: 1, box: [0.114, 0.315, 0.192, 0.261] },
      { col: 2, row: 1, box: [0.367, 0.292, 0.172, 0.224] },
      { col: 2, row: 2, box: [0.382, 0.536, 0.201, 0.241] },
      { col: 2, row: 3, box: [0.399, 0.791, 0.137, 0.182] },
      { col: 3, row: 1, box: [0.635, 0.188, 0.209, 0.297] },
      { col: 3, row: 2, end: true, box: [0.661, 0.564, 0.197, 0.273] },
    ],
  },
  {
    id: 'encampment-2',
    name: 'Encampment 2',
    dungeonType: 'encampment',
    rooms: [
      { col: 1, row: 1, box: [0.075, 0.033, 0.179, 0.245] },
      { col: 1, row: 2, box: [0.094, 0.32, 0.231, 0.247] },
      { col: 1, row: 3, box: [0.068, 0.627, 0.208, 0.286] },
      { col: 2, row: 1, end: true, box: [0.362, 0.033, 0.194, 0.267] },
      { col: 2, row: 3, box: [0.361, 0.627, 0.211, 0.317] },
      { col: 3, row: 1, box: [0.641, 0.006, 0.192, 0.273] },
      { col: 3, row: 2, box: [0.669, 0.289, 0.183, 0.255] },
      { col: 3, row: 3, box: [0.637, 0.555, 0.205, 0.236] },
      { col: 3, row: 4, end: true, box: [0.708, 0.817, 0.144, 0.177] },
    ],
  },
  {
    id: 'encampment-3',
    name: 'Encampment 3',
    dungeonType: 'encampment',
    rooms: [
      { col: 0, row: 2, box: [0.026, 0.375, 0.146, 0.268] },
      { col: 1, row: 2, box: [0.202, 0.413, 0.168, 0.229] },
      { col: 2, row: 0, end: true, box: [0.43, 0.01, 0.146, 0.198] },
      { col: 2, row: 1, box: [0.438, 0.217, 0.174, 0.202] },
      { col: 2, row: 2, box: [0.411, 0.434, 0.168, 0.186] },
      { col: 2, row: 3, box: [0.46, 0.652, 0.138, 0.161] },
      { col: 2, row: 4, end: true, box: [0.407, 0.829, 0.147, 0.167] },
      { col: 3, row: 2, box: [0.628, 0.405, 0.145, 0.283] },
      { col: 4, row: 2, end: true, box: [0.817, 0.434, 0.156, 0.208] },
    ],
  },
  {
    id: 'fortress-1',
    name: 'Fortress 1',
    dungeonType: 'fortress',
    rooms: [
      { col: 0, row: 0, box: [0.144, 0.012, 0.233, 0.288] },
      { col: 0, row: 1, box: [0.158, 0.31, 0.215, 0.186] },
      { col: 0, row: 2, box: [0.203, 0.505, 0.228, 0.186] },
      { col: 0, row: 3, box: [0.136, 0.704, 0.259, 0.28] },
      { col: 1, row: 0, end: true, box: [0.404, 0.0, 0.233, 0.286] },
      { col: 1, row: 3, box: [0.415, 0.698, 0.273, 0.191] },
      { col: 2, row: 1, end: true, box: [0.693, 0.079, 0.262, 0.285] },
      { col: 2, row: 2, box: [0.717, 0.374, 0.208, 0.245] },
      { col: 2, row: 3, box: [0.695, 0.63, 0.263, 0.28] },
    ],
  },
  {
    id: 'fortress-2',
    name: 'Fortress 2',
    dungeonType: 'fortress',
    rooms: [
      { col: 1, row: 0, end: true, box: [0.088, 0.017, 0.186, 0.227] },
      { col: 1, row: 2, end: true, box: [0.065, 0.464, 0.208, 0.23] },
      { col: 2, row: 0, box: [0.339, 0.021, 0.19, 0.2] },
      { col: 2, row: 1, box: [0.353, 0.261, 0.163, 0.189] },
      { col: 2, row: 2, box: [0.325, 0.499, 0.234, 0.153] },
      { col: 2, row: 3, box: [0.33, 0.769, 0.225, 0.138] },
      { col: 2, row: 4, box: [0.589, 0.752, 0.193, 0.171] },
      { col: 3, row: 0, box: [0.605, 0.017, 0.187, 0.227] },
      { col: 3, row: 2, box: [0.609, 0.464, 0.224, 0.23] },
      { col: 3, row: 4, end: true, box: [0.833, 0.736, 0.156, 0.161] },
    ],
  },
  {
    id: 'fortress-3',
    name: 'Fortress 3',
    dungeonType: 'fortress',
    rooms: [
      { col: 0, row: 0, box: [0.144, 0.013, 0.174, 0.189] },
      { col: 0, row: 1, box: [0.166, 0.231, 0.13, 0.15] },
      { col: 0, row: 2, box: [0.166, 0.414, 0.13, 0.15] },
      { col: 0, row: 3, box: [0.166, 0.598, 0.13, 0.148] },
      { col: 0, row: 4, box: [0.166, 0.786, 0.13, 0.153] },
      { col: 1, row: 0, end: true, box: [0.355, 0.013, 0.203, 0.22] },
      { col: 1, row: 2, box: [0.347, 0.348, 0.222, 0.227] },
      { col: 1, row: 4, end: true, box: [0.347, 0.741, 0.18, 0.212] },
      { col: 2, row: 2, end: true, box: [0.607, 0.34, 0.239, 0.244] },
    ],
  },
  {
    id: 'ruins-1',
    name: 'Ruins 1',
    dungeonType: 'ruins',
    rooms: [
      { col: 0, row: 1, end: true, box: [0.126, 0.177, 0.112, 0.236] },
      { col: 0, row: 3, box: [0.116, 0.668, 0.127, 0.148] },
      { col: 1, row: 0, box: [0.313, 0.012, 0.125, 0.152] },
      { col: 1, row: 1, box: [0.286, 0.208, 0.174, 0.185] },
      { col: 1, row: 2, box: [0.313, 0.429, 0.13, 0.185] },
      { col: 1, row: 3, box: [0.291, 0.66, 0.175, 0.144] },
      { col: 1, row: 4, end: true, box: [0.309, 0.845, 0.134, 0.15] },
      { col: 2, row: 0, box: [0.487, 0.013, 0.157, 0.18] },
      { col: 3, row: 0, end: true, box: [0.684, 0.018, 0.187, 0.215] },
    ],
  },
  {
    id: 'ruins-2',
    name: 'Ruins 2',
    dungeonType: 'ruins',
    rooms: [
      { col: 1, row: 2, end: true, box: [0.142, 0.387, 0.112, 0.235] },
      { col: 2, row: 0, box: [0.314, 0.015, 0.126, 0.152] },
      { col: 2, row: 1, box: [0.292, 0.207, 0.175, 0.186] },
      { col: 2, row: 2, box: [0.285, 0.415, 0.178, 0.191] },
      { col: 2, row: 3, box: [0.29, 0.628, 0.173, 0.141] },
      { col: 2, row: 4, end: true, box: [0.29, 0.805, 0.173, 0.144] },
      { col: 3, row: 0, box: [0.507, 0.006, 0.173, 0.188] },
      { col: 3, row: 1, box: [0.521, 0.218, 0.159, 0.176] },
      { col: 4, row: 1, end: true, box: [0.717, 0.219, 0.186, 0.217] },
    ],
  },
  {
    id: 'ruins-3',
    name: 'Ruins 3',
    dungeonType: 'ruins',
    rooms: [
      { col: 1, row: 1, end: true, box: [0.09, 0.056, 0.206, 0.218] },
      { col: 1, row: 2, box: [0.104, 0.392, 0.179, 0.197] },
      { col: 1, row: 3, end: true, box: [0.075, 0.683, 0.202, 0.241] },
      { col: 2, row: 1, box: [0.357, 0.084, 0.181, 0.189] },
      { col: 2, row: 2, box: [0.342, 0.402, 0.202, 0.215] },
      { col: 2, row: 3, box: [0.342, 0.669, 0.202, 0.217] },
      { col: 3, row: 1, end: true, box: [0.61, 0.096, 0.21, 0.192] },
      { col: 3, row: 2, box: [0.648, 0.353, 0.136, 0.306] },
      { col: 3, row: 3, box: [0.609, 0.709, 0.205, 0.224] },
    ],
  },
  {
    id: 'shrine-1',
    name: 'Shrine 1',
    dungeonType: 'shrine',
    rooms: [
      { col: 1, row: 0, end: true, box: [0.15, 0.016, 0.244, 0.259] },
      { col: 1, row: 1, box: [0.165, 0.309, 0.191, 0.273] },
      { col: 2, row: 1, box: [0.404, 0.212, 0.188, 0.288] },
      { col: 2, row: 2, box: [0.38, 0.527, 0.188, 0.262] },
      { col: 2, row: 3, box: [0.437, 0.789, 0.164, 0.195] },
      { col: 3, row: 1, box: [0.666, 0.152, 0.211, 0.329] },
      { col: 3, row: 2, end: true, box: [0.69, 0.54, 0.219, 0.295] },
    ],
  },
  {
    id: 'shrine-2',
    name: 'Shrine 2',
    dungeonType: 'shrine',
    rooms: [
      { col: 1, row: 0, end: true, box: [0.029, 0.013, 0.223, 0.262] },
      { col: 1, row: 1, box: [0.038, 0.305, 0.189, 0.235] },
      { col: 1, row: 2, box: [0.088, 0.584, 0.164, 0.226] },
      { col: 2, row: 0, box: [0.334, 0.028, 0.166, 0.295] },
      { col: 2, row: 2, box: [0.309, 0.557, 0.173, 0.268] },
      { col: 3, row: 0, box: [0.577, 0.02, 0.197, 0.315] },
      { col: 3, row: 2, end: true, box: [0.555, 0.518, 0.172, 0.236] },
      { col: 3, row: 3, box: [0.559, 0.796, 0.154, 0.177] },
      { col: 4, row: 0, box: [0.794, 0.006, 0.161, 0.191] },
      { col: 4, row: 1, box: [0.774, 0.239, 0.191, 0.261] },
      { col: 4, row: 2, box: [0.778, 0.576, 0.201, 0.276] },
    ],
  },
  {
    id: 'shrine-3',
    name: 'Shrine 3',
    dungeonType: 'shrine',
    rooms: [
      { col: 0, row: 4, end: true, box: [0.0, 0.739, 0.136, 0.261] },
      { col: 1, row: 4, box: [0.167, 0.728, 0.143, 0.271] },
      { col: 2, row: 0, box: [0.385, 0.001, 0.143, 0.186] },
      { col: 2, row: 1, box: [0.403, 0.233, 0.157, 0.183] },
      { col: 2, row: 2, end: true, box: [0.299, 0.415, 0.149, 0.215] },
      { col: 2, row: 3, box: [0.448, 0.561, 0.156, 0.22] },
      { col: 2, row: 4, box: [0.34, 0.798, 0.127, 0.2] },
      { col: 3, row: 0, box: [0.571, 0.039, 0.152, 0.238] },
      { col: 3, row: 4, box: [0.572, 0.78, 0.124, 0.218] },
      { col: 4, row: 0, end: true, box: [0.754, 0.001, 0.161, 0.198] },
      { col: 4, row: 1, box: [0.729, 0.233, 0.155, 0.168] },
      { col: 4, row: 2, box: [0.806, 0.401, 0.194, 0.229] },
      { col: 4, row: 3, box: [0.702, 0.63, 0.165, 0.168] },
      { col: 4, row: 4, end: true, box: [0.795, 0.798, 0.181, 0.2] },
    ],
  },
  {
    id: 'tomb-1',
    name: 'Tomb 1',
    dungeonType: 'tomb',
    rooms: [
      { col: 0, row: 2, end: true, box: [0.036, 0.252, 0.159, 0.191] },
      { col: 0, row: 3, box: [0.024, 0.519, 0.178, 0.208] },
      { col: 1, row: 3, box: [0.255, 0.517, 0.159, 0.186] },
      { col: 1, row: 4, end: true, box: [0.229, 0.767, 0.186, 0.188] },
      { col: 2, row: 1, box: [0.47, 0.05, 0.159, 0.191] },
      { col: 2, row: 2, box: [0.428, 0.288, 0.181, 0.164] },
      { col: 2, row: 3, box: [0.47, 0.517, 0.155, 0.258] },
      { col: 3, row: 2, box: [0.647, 0.255, 0.158, 0.224] },
      { col: 4, row: 2, end: true, box: [0.845, 0.255, 0.142, 0.224] },
    ],
  },
  {
    id: 'tomb-2',
    name: 'Tomb 2',
    dungeonType: 'tomb',
    rooms: [
      { col: 0, row: 1, end: true, box: [0.097, 0.042, 0.157, 0.189] },
      { col: 0, row: 2, box: [0.086, 0.302, 0.179, 0.215] },
      { col: 0, row: 3, box: [0.069, 0.58, 0.19, 0.186] },
      { col: 1, row: 2, box: [0.302, 0.295, 0.158, 0.223] },
      { col: 2, row: 1, box: [0.542, 0.095, 0.158, 0.186] },
      { col: 2, row: 2, box: [0.5, 0.33, 0.179, 0.159] },
      { col: 2, row: 3, box: [0.516, 0.55, 0.144, 0.206] },
      { col: 2, row: 4, end: true, box: [0.516, 0.813, 0.144, 0.171] },
      { col: 3, row: 1, end: true, box: [0.736, 0.073, 0.109, 0.221] },
    ],
  },
  {
    id: 'tomb-3',
    name: 'Tomb 3',
    dungeonType: 'tomb',
    rooms: [
      { col: 0, row: 1, end: true, box: [0.032, 0.229, 0.125, 0.267] },
      { col: 1, row: 1, box: [0.208, 0.245, 0.157, 0.221] },
      { col: 2, row: 1, box: [0.401, 0.245, 0.157, 0.221] },
      { col: 3, row: 0, box: [0.651, 0.027, 0.158, 0.182] },
      { col: 3, row: 1, box: [0.619, 0.263, 0.174, 0.205] },
      { col: 3, row: 2, box: [0.632, 0.508, 0.138, 0.144] },
      { col: 3, row: 3, box: [0.632, 0.701, 0.138, 0.129] },
      { col: 3, row: 4, end: true, box: [0.637, 0.858, 0.129, 0.127] },
      { col: 4, row: 0, end: true, box: [0.844, 0.004, 0.111, 0.226] },
    ],
  },
];

/** Every dungeon layout keyed by its stable `id`. */
export const DUNGEON_LAYOUT_BY_ID: Readonly<Record<string, DungeonLayout>> = Object.freeze(
  Object.fromEntries(DUNGEON_LAYOUTS.map((l) => [l.id, l])),
);
