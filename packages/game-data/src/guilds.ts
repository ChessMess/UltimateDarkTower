/**
 * guilds.ts — Alliances' four guilds, and what both sides of their boards say.
 *
 * Read from pictures of the printed boards; see `docs/spreadsheet-import.md`. A guild is
 * dealt to a kingdom at setup, so where it sits is game state and isn't here. Its companions are in `companionCards.ts`.
 */
import type { BuildingType } from './board/gameBoard';

export type GuildId = 'arcane-scouts' | 'paladins-order' | 'druids-circle' | 'thieves-guild';
/** A is the easier side of a guild board, B the harder. */
export type GuildBoardSide = 'A' | 'B';

export interface Guild {
  id: GuildId;
  name: string;
  /** Its guild hall is this building, in the kingdom it was dealt. */
  building: BuildingType;
  /** What each side says for ranks 1 to 4, in order. It applies to heroes in the guild's kingdom, at its present rank only. */
  effects: Readonly<Record<GuildBoardSide, readonly [string, string, string, string]>>;
}

export const GUILDS: readonly Guild[] = [
  {
    id: 'arcane-scouts',
    name: 'Arcane Scouts',
    building: 'Citadel',
    effects: {
      A: [
        'If you start your movement in this kingdom, your base move is -1.',
        'You cannot spend [S] to double your base move.',
        'If you start your movement in this kingdom, your base move is +1.',
        'At the start of your turn, you may place your hero on any space.',
      ],
      B: [
        'You cannot spend potions.',
        'You cannot spend more than 1 potion per turn.',
        'After you Reinforce, gain 1 potion.',
        'After you Reinforce, gain 2 potions.',
      ],
    },
  },
  {
    id: 'paladins-order',
    name: 'Paladins Order',
    building: 'Sanctuary',
    effects: {
      A: [
        'You cannot Cleanse.',
        'You must spend 1[S] to Cleanse.',
        'After you Cleanse, gain +1[S].',
        'After you Cleanse, gain +2[S].',
      ],
      B: [
        'At the end of your turn, lose 3[W].',
        'At the end of the month, lose 6[W].',
        'At the end of your turn, gain 3[W].',
        'At the end of the month, double the number of [W] you have.',
      ],
    },
  },
  {
    id: 'druids-circle',
    name: 'Druids Circle',
    building: 'Village',
    effects: {
      A: [
        'You cannot take a Banner action.',
        'You must spend 1[S] to take your Banner action.',
        'When you take your Banner action, you may spend 1[S] to take it twice.',
        'When you take your Banner action, all other heroes in this kingdom may take your Banner action.',
      ],
      B: [
        'Spaces have no terrain type.',
        'Your champion virtue has no effect.',
        '+2 Wild Advantages in grasslands.',
        'Spaces have all terrain types.',
      ],
    },
  },
  {
    id: 'thieves-guild',
    name: 'Thieves Guild',
    building: 'Bazaar',
    effects: {
      A: [
        'Treasures cost +2[S].',
        'Treasures cost +1[S].',
        'Treasures cost 1 less [S].',
        'When you Reinforce to gain a treasure, also gain the top card of the treasure deck.',
      ],
      B: [
        'At the end of your turn, lose 1 item.',
        'At the end of the month, lose 1 item.',
        'After you Reinforce, gain 1 gear.',
        'Double all values on your gear.',
      ],
    },
  },
];

/** Guilds keyed by their stable `id`. */
export const GUILD_BY_ID = Object.freeze(
  Object.fromEntries(GUILDS.map((g) => [g.id, g])),
) as Readonly<Record<GuildId, Guild>>;
