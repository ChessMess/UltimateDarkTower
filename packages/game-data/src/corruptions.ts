/**
 * corruptions.ts — the 24 corruption cards of the base game and Covenant, and the 30 of Creeping Darkness, the
 * Expeditions Kickstarter's bonus deck. `[S]` = spirit, `[W]` = warriors.
 */

import type { ContentSource } from './heroes';

/** A corruption card. */
export interface Corruption {
  /** Stable, unique kebab-case id. */
  id: string;
  /** Display name. */
  name: string;
  /** Which product the card ships in. */
  source: ContentSource;
  /** The bonus deck it comes in, which not every copy of the product has. */
  deck?: 'Creeping Darkness';
  /** The card's rules text. */
  description: string;
}

export const CORRUPTIONS: readonly Corruption[] = [
  {
    id: 'selfish',
    name: 'Selfish',
    source: 'base',
    description: 'You cannot give other heroes anything when you trade.',
  },
  { id: 'tempted', name: 'Tempted', source: 'base', description: 'Spend 1 extra [S] for glyphs.' },
  {
    id: 'cursed',
    name: 'Cursed',
    source: 'base',
    description: 'You cannot spend more than 4 Advantages per turn.',
  },
  {
    id: 'uncertain',
    name: 'Uncertain',
    source: 'base',
    description: 'After you reinforce, immediately end your turn.',
  },
  {
    id: 'cruel',
    name: 'Cruel',
    source: 'base',
    description: 'After you reinforce at a village, lose 1[S].',
  },
  {
    id: 'feral',
    name: 'Feral',
    source: 'base',
    description: 'If you end your turn on a space with a building, lose 2[S].',
  },
  { id: 'feeble', name: 'Feeble', source: 'base', description: 'You cannot double your move.' },
  {
    id: 'lost',
    name: 'Lost',
    source: 'base',
    description: 'If you end your turn in your home kingdom, lose 1[S].',
  },
  {
    id: 'weak',
    name: 'Weak',
    source: 'base',
    description: 'You cannot carry more than 2 treasures.',
  },
  {
    id: 'feverish',
    name: 'Feverish',
    source: 'base',
    description: 'You cannot Cleanse a building with 3 skulls.',
  },
  {
    id: 'greedy',
    name: 'Greedy',
    source: 'base',
    description: 'After you reinforce at a bazaar, lose 1[S].',
  },
  {
    id: 'suspicious',
    name: 'Suspicious',
    source: 'base',
    description: 'You cannot carry more than 2 potions.',
  },
  {
    id: 'shaken',
    name: 'Shaken',
    source: 'covenant',
    description: 'You cannot take the action of glyphs facing your current kingdom.',
  },
  {
    id: 'reckless',
    name: 'Reckless',
    source: 'covenant',
    description: 'You must roll the haggle die when you take the Reinforce action.',
  },
  {
    id: 'inobservant',
    name: 'Inobservant',
    source: 'covenant',
    description: 'You cannot gain warriors, spirit, or items from battle cards.',
  },
  {
    id: 'indolent',
    name: 'Indolent',
    source: 'covenant',
    description: 'You can only Reinforce in your home kingdom.',
  },
  {
    id: 'fatigued',
    name: 'Fatigued',
    source: 'covenant',
    description: 'Your base move is reduced by 1.',
  },
  { id: 'vain', name: 'Vain', source: 'covenant', description: 'You cannot Battle level 2 foes.' },
  {
    id: 'disreputable',
    name: 'Disreputable',
    source: 'covenant',
    description: 'You must pay 1[S] to take a free Reinforce action.',
  },
  {
    id: 'crestfallen',
    name: 'Crestfallen',
    source: 'covenant',
    description: 'You cannot take a Banner action.',
  },
  {
    id: 'arrogant',
    name: 'Arrogant',
    source: 'covenant',
    description: 'You cannot take the Quest action.',
  },
  {
    id: 'aquaphobic',
    name: 'Aquaphobic',
    source: 'covenant',
    description: 'You lose 1[S] when you cross a river.',
  },
  {
    id: 'timid',
    name: 'Timid',
    source: 'covenant',
    description: 'You cannot enter a space adjacent to the Tower.',
  },
  {
    id: 'snobby',
    name: 'Snobby',
    source: 'covenant',
    description: 'You cannot hold gear. (When you gain this corruption, lose all your gear.)',
  },
  {
    id: 'acrophobic',
    name: 'Acrophobic',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot enter mountain spaces.',
  },
  {
    id: 'agoraphobic',
    name: 'Agoraphobic',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot enter desert spaces.',
  },
  {
    id: 'apathetic',
    name: 'Apathetic',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'When you Cleanse, remove only one skull from the building.',
  },
  {
    id: 'avaricious',
    name: 'Avaricious',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'When you gain this corruption, take all treasures from all other players. (Lose any excess treasures.)',
  },
  {
    id: 'benighted',
    name: 'Benighted',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot gain virtues.',
  },
  {
    id: 'bloodthirsty',
    name: 'Bloodthirsty',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'At the start of your turn, if there are any foes on or adjacent to your space, the only heroic action you can take is to Battle one of them.',
  },
  {
    id: 'brazen',
    name: 'Brazen',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You can Battle only the highest level foe on the board.',
  },
  {
    id: 'claustrophobic',
    name: 'Claustrophobic',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot use Advantages in dungeons.',
  },
  {
    id: 'discouraged',
    name: 'Discouraged',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'You cannot have more than 5 spirit. (Lose any excess spirit when you gain this corruption.)',
  },
  {
    id: 'disgraced',
    name: 'Disgraced',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You do not gain Advantages from your virtues.',
  },
  {
    id: 'distracted',
    name: 'Distracted',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'At the end of your turn, if there is an uncompleted monthly quest, lose 1[W].',
  },
  {
    id: 'fainthearted',
    name: 'Fainthearted',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot enter spaces with foes.',
  },
  {
    id: 'fatalistic',
    name: 'Fatalistic',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot Reinforce outside your home kingdom.',
  },
  {
    id: 'frenzied',
    name: 'Frenzied',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: "At the end of your turn, if you didn't Battle, lose all your warriors.",
  },
  {
    id: 'hesitant',
    name: 'Hesitant',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot use more than one Advantage per battle card.',
  },
  {
    id: 'irredeemable',
    name: 'Irredeemable',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'This corruption is not removed when you Reinforce at a sanctuary.',
  },
  {
    id: 'mercurial',
    name: 'Mercurial',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'When you lose an item, lose 1 more (of any type).',
  },
  {
    id: 'miserly',
    name: 'Miserly',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'When you Reinforce at a bazaar, citadel, or village, you cannot use the enhanced effect.',
  },
  {
    id: 'needy',
    name: 'Needy',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'At the end of your turn, if you have no warriors, lose 1[S].',
  },
  {
    id: 'notorious',
    name: 'Notorious',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot Cleanse in your home kingdom.',
  },
  {
    id: 'obsessed',
    name: 'Obsessed',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot spend items.',
  },
  {
    id: 'petrified',
    name: 'Petrified',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot Reinforce in a building space with skulls.',
  },
  {
    id: 'pusillanimous',
    name: 'Pusillanimous',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'When you Battle, gain 1 less Advantage for each skull on or adjacent to your space.',
  },
  {
    id: 'pyromania',
    name: 'Pyromania',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'At the end of your turn, if you are in a building space, destroy that building.',
  },
  {
    id: 'star-crossed',
    name: 'Star-Crossed',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'All revealed glyphs are also considered to be facing your home kingdom.',
  },
  {
    id: 'timorous',
    name: 'Timorous',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'You cannot Battle level 3 foes.',
  },
  {
    id: 'unassuming',
    name: 'Unassuming',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'When you gain warriors, gain 5 fewer.',
  },
  {
    id: 'unimpressive',
    name: 'Unimpressive',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'You cannot have more than 20 warriors. (Lose any excess warriors when you gain this corruption.)',
  },
  {
    id: 'unrepentant',
    name: 'Unrepentant',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description: 'At the end of the month, remove 3 skulls from the supply.',
  },
  {
    id: 'winded',
    name: 'Winded',
    source: 'expeditions',
    deck: 'Creeping Darkness',
    description:
      'You cannot spend moves after you take a heroic action. (Effects can still move you.)',
  },
];

/** Corruption entries keyed by their stable `id`. */
export const CORRUPTIONS_BY_ID: Readonly<Record<string, Corruption>> = Object.freeze(
  CORRUPTIONS.reduce<Record<string, Corruption>>((acc, entry) => {
    acc[entry.id] = entry;
    return acc;
  }, {}),
);
