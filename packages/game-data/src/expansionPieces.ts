/**
 * expansionPieces.ts — the skulls, tokens and figures the expansions add, and what each does.
 *
 * Reworded from the rulebooks, whose component lists the counts are from, but for the power skulls: the
 * Alliances rulebook lists 8 of each kind, and the box holds 11 (counted). Cards aren't here: they're in the card datasets.
 * Expeditions' site tokens are in `EXPEDITIONS`, its torments and gear upgrades in `expeditionCards.ts`.
 */
import type { ContentSource } from './heroes';

export interface ExpansionPiece {
  id: string;
  name: string;
  source: ContentSource;
  count: number;
  /** Skulls only. */
  color?: string;
  /** Power skulls only: what a hero loses on entering its space. */
  lose?: string;
  text: string;
}

export const EXPANSION_PIECES: readonly ExpansionPiece[] = [
  {
    id: 'doom-skull',
    name: 'Doom skull',
    source: 'covenant',
    count: 12,
    color: 'black',
    text: "Drop these only when an event says to. Can't be cleansed, moved, removed or returned to the supply; it leaves the game only when its building is destroyed. For anything else it counts as a regular skull.",
  },
  {
    id: 'foundation',
    name: 'Foundation',
    source: 'covenant',
    count: 4,
    text: "Holds the place of a monument that isn't built yet. Not a building, and can't hold skulls. Holds up to 3 offerings; with 3, a hero in its space can take the Build heroic action to complete the monument.",
  },
  {
    id: 'offering',
    name: 'Offering',
    source: 'covenant',
    count: 12,
    text: "Put one on a foundation each time any hero meets the condition on that monument's card, up to 3.",
  },
  {
    id: 'wasteland',
    name: 'Wasteland',
    source: 'covenant',
    count: 32,
    text: "The space has no terrain type and can't gain one. A hero who enters can't leave it that turn. Only an effect that says so removes it, and a kingdom whose monument has been completed gains no more.",
  },
  {
    id: 'charge',
    name: 'Charge',
    source: 'covenant',
    count: 10,
    text: 'Kept on a wand: it starts with the number on its card, and spending them uses it. A wand can hold any number.',
  },
  {
    id: 'blessing',
    name: 'Blessing',
    source: 'covenant',
    count: 8,
    text: "+1 Wild Advantage. Spend it during a heroic action; any left at the end of your turn are lost. Not an item, and can't be traded. The supply is limited.",
  },
  {
    id: 'quarry',
    name: 'Quarry',
    source: 'covenant',
    count: 1,
    text: "The Relentless Warden's, placed with their Banner action. It marks one foe, which can be the adversary, and stays on it until that foe is gone.",
  },
  {
    id: 'protection',
    name: 'Protection',
    source: 'covenant',
    count: 6,
    text: "The Reverent Astromancer's, placed by the Ritual of Warding spell. The next wasteland or foe that would spawn on its space doesn't (remove that foe in the app too), then the token goes back to the supply. It doesn't stop the adversary.",
  },
  {
    id: 'blight-skull',
    name: 'Blight skull',
    source: 'alliances',
    count: 11,
    color: 'green',
    lose: '1 item',
    text: 'Works as a regular skull, and a hero who enters its space also loses what it takes. With several there, resolve each in any order.',
  },
  {
    id: 'omen-skull',
    name: 'Omen skull',
    source: 'alliances',
    count: 11,
    color: 'purple',
    lose: '1[I]',
    text: 'Works as a regular skull, and a hero who enters its space also loses what it takes. With several there, resolve each in any order.',
  },
  {
    id: 'fire-skull',
    name: 'Fire skull',
    source: 'alliances',
    count: 11,
    color: 'red',
    lose: '4[W]',
    text: 'Works as a regular skull, and a hero who enters its space also loses what it takes. With several there, resolve each in any order.',
  },
  {
    id: 'frost-skull',
    name: 'Frost skull',
    source: 'alliances',
    count: 11,
    color: 'blue',
    lose: '1[S]',
    text: 'Works as a regular skull, and a hero who enters its space also loses what it takes. With several there, resolve each in any order.',
  },
  {
    id: 'influence',
    name: 'Influence',
    source: 'alliances',
    count: 25,
    text: "One pool, shared by all heroes. The Influence heroic action at a guild hall gains 2[I], and each month's end gains 1[I] for every building without skulls. Spend 5[I] as a Reinforce at a guild hall to raise that guild a rank. The supply is unlimited.",
  },
  {
    id: 'battlement',
    name: 'Battlement',
    source: 'alliances',
    count: 4,
    text: "The Archwright's: +1 Wild Advantage in battle. See their banner action and virtues.",
  },
  {
    id: 'path-token',
    name: 'Path',
    source: 'expeditions',
    count: 60,
    text: 'Shows what entering that space of the expedition board costs: spirit, warriors, potions, a gear, or placing a skull in your kingdom. It stays there and costs the same every time.',
  },
  {
    id: 'expedition-mover',
    name: 'Expedition mover',
    source: 'expeditions',
    count: 1,
    text: "Marks where the heroes are on the expedition board. Each space takes one of your own moves; moves from other effects can't be used. Bringing it back to the start pays out the rewards collected.",
  },
  {
    id: 'major-reward-token',
    name: 'Major reward',
    source: 'expeditions',
    count: 8,
    text: 'Goes to the spoils when the mover reaches it. Draw a major reward card for it once the mover is back at the start.',
  },
  {
    id: 'minor-reward-token',
    name: 'Minor reward',
    source: 'expeditions',
    count: 9,
    text: 'Goes to the spoils when the mover reaches it. Draw a minor reward card for it once the mover is back at the start.',
  },
  {
    id: 'brinewraith',
    name: 'Brinewraith',
    source: 'expeditions',
    count: 1,
    text: "The Grizzled Mariner's companion figure, which starts in their space and moves with their banner action. It isn't a hero, and foes' events don't affect it.",
  },
];

/** Expansion pieces keyed by their stable `id`. */
export const EXPANSION_PIECE_BY_ID: Readonly<Record<string, ExpansionPiece>> = Object.freeze(
  Object.fromEntries(EXPANSION_PIECES.map((p) => [p.id, p])),
);
