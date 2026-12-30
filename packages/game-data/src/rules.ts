/**
 * rules.ts — the numbers and tables the rulebooks give, which no card or roster holds.
 *
 * Only what is printed: an app decides for itself how much of it to enforce. Exceptions belong to the card that makes
 * them: see `Hero.startingWarriors`, `Hero.extraCorruptions`, `Hero.startingCorruptions` and `CompanionCard.extraTreasures`.
 */
import type { BoardKingdom, BuildingType } from './board/gameBoard';

/** The four kingdoms, clockwise from the north. */
export const KINGDOMS: readonly BoardKingdom[] = Object.freeze(['north', 'east', 'south', 'west']);

export const GAME_RULES = Object.freeze({
  /** The heroes lose when the last month ends. */
  months: 6,
  /** Skulls set aside for a game. The starting ones come out of these. */
  skulls: 24,
  /** On each sanctuary and village at setup. */
  startingSkullsPerBuilding: 2,
  /** The skull that destroys a building. All of them leave the game with it. */
  skullsToDestroyBuilding: 4,
  startingWarriors: 7,
  startingSpirit: 1,
  /** The corruption that loses the game. */
  corruptionsToLose: 3,
  /** Virtue tiles a hero unlocks during play. */
  heroVirtues: 3,
  /** The most treasures a hero can carry. */
  treasures: 4,
  /** Treasures for sale in the base game. */
  market: 3,
  /** Treasures for sale with Alliances or Covenant. */
  marketWithExpansion: 4,
  /** Spirit for a treasure from the market. */
  treasurePrice: 2,
  /** Alliances: the influence the heroes start with, shared. */
  startingInfluence: 8,
  /** Alliances: the highest rank of a guild. */
  guildRanks: 4,
  /** Covenant: the offerings that build a monument. */
  offeringsPerMonument: 3,
});

/** Heroic turns in a month, by number of players. Gritty has fewer; the app decides how many. */
export const TURNS_PER_MONTH: Readonly<Record<1 | 2 | 3 | 4, number>> = Object.freeze({
  1: 6,
  2: 7,
  3: 8,
  4: 9,
});

/** What the Reinforce action gives at a building: the free effect, or the enhanced one for its price. */
export interface ReinforceEffect {
  building: BuildingType;
  free: string;
  /** Spirit the enhanced effect costs. */
  spirit: number;
  enhanced: string;
}

export const REINFORCE_EFFECTS: readonly ReinforceEffect[] = [
  { building: 'Citadel', free: '1 potion', spirit: 5, enhanced: '1 virtue' },
  { building: 'Sanctuary', free: '1 spirit', spirit: 5, enhanced: 'remove all your corruptions' },
  { building: 'Village', free: '6 warriors', spirit: 1, enhanced: '12 warriors' },
  {
    building: 'Bazaar',
    free: '1 gear',
    spirit: GAME_RULES.treasurePrice,
    enhanced: '1 treasure from the market',
  },
];

/** The haggle die's six faces. Rolling it before you Reinforce is optional. */
export const HAGGLE_DIE: readonly string[] = [
  'Blank: Reinforce as normal',
  'Gain 3 warriors after you Reinforce',
  'Gain 1 potion after you Reinforce',
  'Gain 1 gear after you Reinforce',
  'Reinforce cancelled',
  'Reinforce cancelled',
];
