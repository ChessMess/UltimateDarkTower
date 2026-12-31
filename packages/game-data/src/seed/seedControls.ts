/**
 * What a game seed decides, and what it doesn't. The full account is in `docs/SEED_FORMAT.md`.
 */
export interface SeedControl {
  name: string;
  /**
   * `setup`: a choice stored in the seed's first six characters. `yes`: random, but the same every
   * time the seed is played. `no`: picked without the seed, so it can differ between two such games.
   */
  followsSeed: 'setup' | 'yes' | 'no';
  /** What closing and resuming the game does to it. */
  afterResuming:
    | 'Stays the same'
    | 'Stops following the seed'
    | 'Follows it from the start again'
    | 'Random either way';
  /** Where it is in the seed, or what else it depends on. */
  detail?: string;
}

const setup = (name: string, detail: string): SeedControl => ({
  name,
  followsSeed: 'setup',
  afterResuming: 'Stays the same',
  detail,
});
const planned = (name: string, detail?: string): SeedControl => ({
  name,
  followsSeed: 'yes',
  afterResuming: 'Stays the same',
  ...(detail && { detail }),
});
const duringPlay = (
  name: string,
  afterResuming: SeedControl['afterResuming'],
  detail: string,
): SeedControl => ({ name, followsSeed: 'yes', afterResuming, detail });
const unseeded = (name: string, detail?: string): SeedControl => ({
  name,
  followsSeed: 'no',
  afterResuming: 'Random either way',
  ...(detail && { detail }),
});

export const SEED_CONTROLS: readonly SeedControl[] = [
  setup('Foes', 'Character 1, and part of character 2 for the level 4 foe'),
  setup('Adversary', 'Character 2'),
  setup('Ally', 'Character 3. It also decides the main goal'),
  setup('Difficulty', 'Character 4'),
  setup('Alliances and Monuments', 'Character 4'),
  setup('Cooperative or competitive', 'Character 4'),
  setup('Number of players', 'Character 6'),

  planned('Length of each month'),
  planned('Tower rotations', 'When they come, and how the drums turn'),
  planned('Order the seals come off'),
  planned('Foe events', 'When foes spawn, level up and act'),
  planned('Rumors and monthly adversary events'),
  planned('Quests', 'Which ones, where they are and what they ask for'),
  planned(
    'Dungeon layouts',
    'One rebuilt after you leave it no longer follows the seed if you have resumed',
  ),
  planned('Which Monuments are in the game'),
  planned('Buildings that start with skulls', 'Heroic only'),

  duringPlay('Battle cards', 'Stops following the seed', 'Depends on every deal so far, in order'),
  duringPlay(
    'Spaces of foes added by later events',
    'Stops following the seed',
    'Depends on what has happened in the game so far',
  ),
  duringPlay('Monument events', 'Stops following the seed', 'Where and when they happen'),
  duringPlay(
    'Foes picked by events, companions and Gravemaw',
    'Follows it from the start again',
    'Depends on which foes are on the board',
  ),
  duringPlay(
    'Berat’s dungeon rolls',
    'Follows it from the start again',
    'Depends on how many times Berat has rolled',
  ),
  duringPlay(
    'When a companion’s help arrives',
    'Follows it from the start again',
    'Depends on when you recruited them',
  ),

  unseeded('Space where the adversary arrives'),
  unseeded('Space the adversary retreats to'),
  unseeded('When the adversary attacks', 'Once it is on the board'),
  unseeded('Companion Isa the Exile asks for'),
  unseeded('Guild in an event that doesn’t name one'),
  unseeded('Tower sounds and lights', 'When they are picked at random'),
  unseeded('Random buttons during setup'),
];
