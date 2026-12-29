/**
 * potionsAndGear.ts — the potion and gear cards.
 *
 * Gilded Alembic and Aqua Vitae come from the printed Expeditions rulebook (p. 9/11);
 * Reinforced Staves and Rugged Garb from the printed cards.
 */

import type { ContentSource } from './heroes';

/** A potion or gear card. */
export interface PotionOrGear {
  /** Stable, unique kebab-case id. */
  id: string;
  /** Display name. */
  name: string;
  /** Which deck the card belongs to. */
  kind: 'potion' | 'gear';
  /** The card's rules text. */
  effect?: string;
  /** How many copies are in the deck. */
  count: number;
  /** Potion colour, for potions. */
  color?: string;
  /** Which product the card ships in, for gear. */
  source?: ContentSource;
  /** Set where the source row is incomplete. */
  needsReview?: boolean;
  /** Why this row is incomplete. */
  sourceNote?: string;
}

export const POTIONS_AND_GEAR: readonly PotionOrGear[] = [
  {
    id: 'potion-of-fortunes-favor',
    name: "Potion of Fortune's Favor",
    kind: 'potion',
    effect: 'Spend to gain +1 Wild Advantage',
    count: 3,
    color: 'white',
  },
  {
    id: 'potion-of-the-golden-sun',
    name: 'Potion of the Golden Sun',
    kind: 'potion',
    effect: 'Spend to gain 1[S].',
    count: 3,
    color: 'gold',
  },
  {
    id: 'potion-of-dragon-teeth',
    name: 'Potion of Dragon Teeth',
    kind: 'potion',
    effect: 'Spend to gain 6[W].',
    count: 3,
    color: 'red',
  },
  {
    id: 'potion-of-purifying-breath',
    name: 'Potion of Purifying Breath',
    kind: 'potion',
    effect: 'Spend to remove up to 2 skulls from any building.',
    count: 3,
    color: 'blue',
  },
  {
    id: 'potion-of-the-sirens-song',
    name: "Potion of the Siren's Song",
    kind: 'potion',
    effect: 'Spend to move any foe up to 2 spaces.',
    count: 3,
    color: 'green',
  },
  {
    id: 'potion-of-one-thousand-strides',
    name: 'Potion of One Thousand Strides',
    kind: 'potion',
    effect: 'Spend to move any hero up to 3 spaces.',
    count: 3,
    color: 'yellow',
  },
  {
    id: 'leather-armor',
    name: 'Leather Armor',
    kind: 'gear',
    effect: 'Prevent up to 2[W] losses per battle card.',
    count: 3,
    source: 'base',
  },
  {
    id: 'blessed-scepters',
    name: 'Blessed Scepters',
    kind: 'gear',
    effect: 'After you Reinforce, remove 1 skull from the building on your space.',
    count: 3,
    source: 'base',
  },
  {
    id: 'brass-talismans',
    name: 'Brass Talismans',
    kind: 'gear',
    effect: '+1 Magic Advantage',
    count: 3,
    source: 'base',
  },
  {
    id: 'dusky-cloaks',
    name: 'Dusky Cloaks',
    kind: 'gear',
    effect: '+1 Stealth Advantage',
    count: 3,
    source: 'base',
  },
  {
    id: 'longswords',
    name: 'Longswords',
    kind: 'gear',
    effect: '+1 Melee Advantage',
    count: 3,
    source: 'base',
  },
  {
    id: 'trusted-maps',
    name: 'Trusted Maps',
    kind: 'gear',
    effect: 'Your base move is +1',
    count: 3,
    source: 'base',
  },
  {
    id: 'fell-snares',
    name: 'Fell Snares',
    kind: 'gear',
    effect: '+1 Beast Advantage',
    count: 3,
    source: 'expeditions',
  },
  {
    id: 'fulgent-relics',
    name: 'Fulgent Relics',
    kind: 'gear',
    effect: '+1 Undead Advantage',
    count: 3,
    source: 'expeditions',
  },
  {
    id: 'gilded-alembic',
    name: 'Gilded Alembic',
    kind: 'gear',
    effect: 'After you Quest, gain 1 potion and 3[W].',
    count: 3,
    source: 'expeditions',
  },
  {
    id: 'reinforced-staves',
    name: 'Reinforced Staves',
    kind: 'gear',
    effect: '+1 Humanoid Advantage',
    count: 3,
    source: 'expeditions',
  },
  {
    id: 'aqua-vitae',
    name: 'Aqua Vitae',
    kind: 'gear',
    effect: 'After you Cleanse, move up to 2 spaces.',
    count: 3,
    source: 'expeditions',
  },
  {
    id: 'rugged-garb',
    name: 'Rugged Garb',
    kind: 'gear',
    effect: 'Prevent 1[S] loss per Battle or Quest action.',
    count: 3,
    source: 'expeditions',
  },
];

/** PotionOrGear entries keyed by their stable `id`. */
export const POTIONS_AND_GEAR_BY_ID: Readonly<Record<string, PotionOrGear>> = Object.freeze(
  POTIONS_AND_GEAR.reduce<Record<string, PotionOrGear>>((acc, entry) => {
    acc[entry.id] = entry;
    return acc;
  }, {}),
);
