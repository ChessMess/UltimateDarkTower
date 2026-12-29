/**
 * The card names a player board can hold, derived from the box inventory (PRD-03 §9).
 * These are the names a save holds; `cardText.ts` has what each card says.
 *
 * Covenant adds nothing to these lists but its Astromancer's spells, and Alliances only its companions. Expeditions
 * aren't here yet.
 */
import { COMPANION_CARDS, EXPANSIONS, SPELLS } from '@/lib/udtData';
import type { ListKey } from '@/session';

export interface ItemOption {
  /** The stored value — a plain card name, so saves stay `string[]`. */
  value: string;
  /** What the dropdown shows; companions carry their title. */
  label: string;
}

/** Which box-inventory category backs each list. Note the singular `Companion`. */
const CATEGORY: Record<Exclude<ListKey, 'spells'>, string> = {
  gear: 'Gear',
  questItems: 'Quest Items',
  companions: 'Companion',
};

function optionsFor(category: string): ItemOption[] {
  const components =
    EXPANSIONS['Base Game'].categories.find((c) => c.name === category)?.components ?? [];
  return components.flatMap((c) =>
    c.name
      ? [{ value: c.name, label: c.description ? `${c.name} — ${c.description}` : c.name }]
      : [],
  );
}

/** Card names per list, in box-inventory (alphabetical) order. */
export const ITEM_OPTIONS: Record<ListKey, ItemOption[]> = {
  gear: optionsFor(CATEGORY.gear),
  questItems: optionsFor(CATEGORY.questItems),
  companions: optionsFor(CATEGORY.companions),
  spells: SPELLS.map((s) => ({
    value: s.name,
    label: s.kind === 'invocation' ? `${s.name} (invocation)` : s.name,
  })),
};

/** Alliances' twelve, who join as their guilds rise. */
export const GUILD_COMPANIONS: ItemOption[] = COMPANION_CARDS.filter((c) => c.guild).map((c) => ({
  value: c.name,
  label: `${c.name} — ${c.title} (${c.guild})`,
}));
