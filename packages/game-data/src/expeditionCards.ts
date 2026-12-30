/**
 * expeditionCards.ts — the Expeditions torments, reward cards and gear upgrades.
 *
 * Read from the printed components in unboxing videos (see `docs/spreadsheet-import.md`).
 * `[S]` = spirit, `[W]` = warriors.
 */
import type { TormentTier } from './expeditions';

/** A torment tile. Only a major reward removes one. */
export interface Torment {
  id: string;
  /** Foe torments have a tier; a `Global` one applies to every hero. */
  tier: Exclude<TormentTier, 'None'> | 'Global';
  text: string;
}

const torments = (tier: Torment['tier'], texts: readonly string[]): Torment[] =>
  texts.map((text, i) => ({ id: `${tier.toLowerCase()}-${i + 1}`, tier, text }));

/** All 32 torments. The tiles have no names, so the ids just number them within their tier. */
export const TORMENTS: readonly Torment[] = [
  ...torments('Lesser', [
    'You cannot use gear when you Battle this foe.',
    'Before you Battle this foe, first place 1 skull on or adjacent to their space.',
    'When you Battle this foe, gain one less spirit.',
    'You cannot use Advantages when you Battle this foe if there are 4 or more skulls in your current kingdom.',
    "This foe's space does not have a terrain type and cannot gain one.",
    "You cannot Cleanse on or adjacent to this foe's space.",
  ]),
  ...torments('Greater', [
    'Before you Battle this foe, first place 2 skulls on or adjacent to their space.',
    "You cannot use more than 1 Advantage on each of this foe's battle cards.",
    'When you Battle this foe, you must spend 3[W] for each Advantage you use.',
    'You can Battle this foe only in your home kingdom.',
    'When you Battle this foe, you can use only Wild Advantages.',
    'You cannot Cleanse in a kingdom with this foe.',
  ]),
  ...torments('Nightmare', [
    'You cannot Reinforce in a kingdom with this foe.',
    'You cannot Battle this foe if there are any skulls in its kingdom.',
    'You cannot take your Banner action while this foe is on the board.',
    "You must use 2 Advantages each time you improve this foe's battle cards.",
    'Before you Battle this foe, first lose 2[S].',
    'Before you Battle this foe, first lose 1 treasure.',
    "Resolve this foe's strike events twice.",
    'Before you Battle this foe, first place 3 skulls on or adjacent to their space.',
  ]),
  ...torments('Global', [
    'You must spend 1[S] to take your Banner action.',
    'You must spend 1[S] when you Reinforce to gain gear or potions.',
    'You must spend 1 additional spirit to double your move.',
    'The treasure market is reduced by 2.',
    'When you Cleanse, place one skull from the supply on this torment. Return them to the supply if you remove this torment.',
    'You cannot spend moves after you cross a river. (Effects can still move you.)',
    'When you Reinforce at a village, gain half as many warriors.',
    'Virtues cost 2 additional spirit.',
    'You cannot remove corruptions at a sanctuary.',
    'After you Cleanse or Quest, gain one less spirit.',
    'If you would gain a corruption, gain two instead.',
    'You must take your Reinforce action before your heroic action.',
  ]),
];

/** A major or minor reward card. */
export interface ExpeditionReward {
  id: string;
  name: string;
  /** `event` and `item` are major rewards. An item is kept, and doesn't count as a treasure. */
  kind: 'event' | 'item' | 'minor';
  /** `Expedition.id`; absent on minor rewards, whose types the expeditions share. */
  expedition?: string;
  text: string;
  /** What an item adds when you spend Advantages. */
  advantage?: string;
  /** Cards of it in each expedition's deck, by `Expedition.id`: 12 major and 12 minor in all. */
  copies: Readonly<Record<string, number>>;
}

const slug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-');

const reward = (
  kind: ExpeditionReward['kind'],
  expedition: string | undefined,
  rows: readonly (readonly [
    name: string,
    text: string,
    advantage?: string,
    copies?: ExpeditionReward['copies'],
  ])[],
): ExpeditionReward[] =>
  rows.map(([name, text, advantage, copies]) => ({
    id: slug(name),
    name,
    kind,
    ...(expedition && { expedition }),
    text,
    ...(advantage && { advantage }),
    copies: copies ?? (expedition ? { [expedition]: kind === 'event' ? 6 : 1 } : {}),
  }));

/** Each expedition's event and six items, then the minor rewards. */
export const EXPEDITION_REWARDS: readonly ExpeditionReward[] = [
  ...reward('event', 'gasping-mountains', [
    ['Strength of Will', 'Choose one: Remove a torment. OR One hero gains a virtue.'],
  ]),
  ...reward('item', 'gasping-mountains', [
    [
      'Codex of Dust & Memory',
      'While adjacent to a guardian statue, you may Reinforce and spend 2[S] to remove all your corruptions.',
      '+2 Undead Advantages',
    ],
    [
      'Codex of Forgotten Silence',
      'At the start of your turn, if you are adjacent to a guardian statue, gain 1[S].',
      '+2 Magic Advantages',
    ],
    [
      'Codex of the Broken Hour',
      'At the end of your turn, if you are adjacent to a guardian statue, spend this instead of dropping a skull into the Tower and take another turn.',
      '+1 Wild Advantage',
    ],
    [
      'Codex of the End',
      'While adjacent to a guardian statue, gain +2 Wild Advantages vs. the adversary.',
      '+1 Wild Advantage',
    ],
    [
      'Codex of the Gate',
      'While adjacent to a guardian statue, spend 1 move to move adjacent to any other guardian statue.',
      '+2 Stealth Advantages',
    ],
    [
      'Codex of the Moon',
      'At the end of your turn, if you are adjacent to a guardian statue, gain 1 potion.',
      '+2 Wild Advantages when you Quest',
    ],
  ]),
  ...reward('event', 'inkstain-isles', [
    ["Mistmother's Gift", 'Choose one: Remove a torment. OR Remove a corruption.'],
  ]),
  ...reward('item', 'inkstain-isles', [
    [
      'Bloodmail Armor',
      'While adjacent to a dark altar, prevent up to 4[W] losses from each battle card or event.',
      '+1 Undead Advantage, +1 Magic Advantage',
    ],
    [
      'Stranglevine Totem',
      'Once per turn, if you are adjacent to a dark altar, move a foe up to 2 spaces.',
      '+1 Beast Advantage, +1 Melee Advantage',
    ],
    [
      "Shrike's Crown",
      'When you defeat a level 3 or level 4 foe, you may complete a non-dungeon monthly quest.',
      '+1 additional Wild Advantage for each skull you return from a dark altar',
    ],
    [
      'Entropic Pearl',
      'When a skull would be added to your current kingdom, you may place it on any dark altar instead.',
      '+2 Wild Advantages if there are 3 or more skulls on or adjacent to your space',
    ],
    [
      'Mask of Infinite Vision',
      'At the start of your turn, you may return 2 skulls from an adjacent dark altar to gain the top card of the treasure deck.',
      '+1 Stealth Advantage, +1 Humanoid Advantage',
    ],
    [
      "Sea's Call",
      'At the start and end of your turn, you may return a skull from an adjacent dark altar to place yourself in any space.',
      '+1 Wild Advantage while adjacent to a river',
    ],
  ]),
  ...reward('event', 'brassbound-league', [
    [
      'The Heavens Align',
      'Choose one: Remove a torment. OR One hero gains a treasure from the market.',
    ],
  ]),
  ...reward(
    'item',
    'brassbound-league',
    (
      [
        [
          'Contract of Gulnar',
          'After you Reinforce at a lotus workshop, you may spend 1 move to gain 2 potions.',
        ],
        [
          'Contract of Saabir',
          'After you Reinforce at a lotus workshop, you may spend 1 potion to remove a corruption.',
        ],
        [
          'Contract of Maajida',
          'When you Reinforce at a lotus workshop, gain the chosen effect twice.',
        ],
        [
          'Contract of Nabeela',
          'After you Reinforce at a lotus workshop, you may spend a treasure to gain a virtue.',
        ],
        [
          'Contract of Haaziq',
          'After you Reinforce at a lotus workshop, you may spend a gear to gain the top card of the treasure deck.',
        ],
        [
          'Contract of Zuhoor',
          'After you Reinforce at a lotus workshop, you may spend 1[S] to place a hero in any space.',
        ],
      ] as const
    ).map(([name, text]) => [name, text, '+1 Wild Advantage if you Reinforced this turn'] as const),
  ),
  ...reward('event', 'umberwood', [
    ["Nature's Blessing", 'Choose one: Remove a torment. OR Remove a foe.'],
  ]),
  ...reward('item', 'umberwood', [
    [
      'Stone of Heavenly Heights',
      'You may Reinforce in a mountain space without a building to gain 12[W].',
      '+1 Wild Advantage in mountains',
    ],
    [
      'Stone of the Blistering Sky',
      'You may Reinforce in a desert space without a building to gain 2[S].',
      '+1 Wild Advantage in deserts',
    ],
    [
      'Stone of Ancient Wisdom',
      'You may Reinforce in a grassland space without a building and spend 2[S] to remove a corruption.',
      '+1 Wild Advantage in grasslands',
    ],
    [
      'Stone of the Verdant Dragon',
      'You may Reinforce in a forest space without a building to gain 1[S] and move a foe up to 2 spaces.',
      '+1 Wild Advantage in forests',
    ],
    [
      'Stone of the West Wind',
      'You may Reinforce in a hill space without a building to gain 6[W] and move a hero up to 2 spaces.',
      '+1 Wild Advantage in hills',
    ],
    [
      'Stone of the Bountiful Deep',
      'You may Reinforce in a lake space without a building to gain the top card of the treasure deck.',
      '+2 Wild Advantages in lakes',
    ],
  ]),
  ...reward('minor', undefined, [
    [
      'Hidden Vault',
      'One hero gains the top card of the treasure deck.',
      undefined,
      { 'brassbound-league': 2, 'inkstain-isles': 2, umberwood: 2 },
    ],
    [
      'Curious Merchant',
      'One hero gains a gear from outside the game.',
      undefined,
      { 'brassbound-league': 3, umberwood: 2 },
    ],
    [
      'Wild-Eyed Mercenaries',
      'One hero gains 10[W].',
      undefined,
      { 'brassbound-league': 2, 'gasping-mountains': 2, 'inkstain-isles': 1 },
    ],
    [
      'Itinerant Ritualist',
      'One hero removes a corruption.',
      undefined,
      { 'brassbound-league': 2, 'gasping-mountains': 1, 'inkstain-isles': 2 },
    ],
    [
      'Rejuvenating Pool',
      'One hero gains 2[S].',
      undefined,
      { 'brassbound-league': 1, 'gasping-mountains': 2, 'inkstain-isles': 2 },
    ],
    [
      'Unexpected Shortcut',
      'Remove a path token from any path.',
      undefined,
      { 'gasping-mountains': 4, 'inkstain-isles': 4, umberwood: 2 },
    ],
    [
      'Auspicious Portent',
      'Remove 3 skulls from the board.',
      undefined,
      { 'gasping-mountains': 2, 'inkstain-isles': 1, umberwood: 2 },
    ],
    [
      'Lost Expedition',
      'One hero gains 3 potions.',
      undefined,
      { 'brassbound-league': 2, 'gasping-mountains': 1, umberwood: 4 },
    ],
  ]),
];

/** Expedition reward cards keyed by their stable `id`. */
export const EXPEDITION_REWARD_BY_ID: Readonly<Record<string, ExpeditionReward>> = Object.freeze(
  Object.fromEntries(EXPEDITION_REWARDS.map((r) => [r.id, r])),
);

/**
 * The Clever Tinkerer's gear upgrades, one of each. A gear holds one, which goes back to the
 * Tinkerer's supply when that gear is lost or spent.
 */
export const GEAR_UPGRADES: readonly { id: string; name: string; text: string }[] = (
  [
    ['Songsteel Chasing', 'Spend this gear to gain +2 Wild Advantages in Battle.'],
    ['Autodistiller', 'When you defeat a foe, gain 1 potion.'],
    ['Shineguide', '+1 Wild Advantage when you Quest.'],
    ['Quicksilver Core', 'You may count this gear as any item type.'],
    ['Dryadic Girding', 'If you start your turn in a non-building space, your base move is +1.'],
    ['Morphic Runes', 'Spend this gear to gain 2[S].'],
  ] as const
).map(([name, text]) => ({ id: slug(name), name, text }));
