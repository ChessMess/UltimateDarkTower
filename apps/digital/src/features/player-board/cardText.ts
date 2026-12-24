/**
 * What the cards and virtue tiles say, from `ultimatedarktowerdata`. Looked up by the stored name, so saves hold only
 * names. The text is © Restoration Games, shown with permission.
 */
import {
  COMPANION_CARDS,
  CORRUPTIONS,
  HERO_BY_ID,
  KINGDOM_VIRTUES,
  MONUMENT_CARDS_BY_ID,
  POTIONS_AND_GEAR,
  QUEST_ITEMS,
  SPELLS,
  TREASURES,
  type Virtue,
} from '@/lib/udtData';
import type { DeckKey, Kingdom, ListKey } from '@/session';

const ICONS: Record<string, string> = { S: 'spirit', W: 'warriors', I: 'influence', C: 'charges' };
/** The data writes the cards' icons as codes: `2[S]` is two spirit. */
export const spellOut = (text: string): string =>
  text.replace(/(\d*)\s?\[([SWIC])\]/g, (_, n: string, icon: string, at: number) => {
    const word = n === '1' ? ICONS[icon].replace(/s$/, '') : ICONS[icon];
    return n ? `${n} ${word}` : at ? ` ${word}` : word;
  });

const lines = (...parts: (string | undefined)[]) => spellOut(parts.filter(Boolean).join(' '));

type CardList = ListKey | DeckKey;
const potionsAndGear = new Map(POTIONS_AND_GEAR.map((g) => [g.name, lines(g.effect)]));
const TEXT: Record<CardList, Map<string, string>> = {
  gear: potionsAndGear,
  potions: potionsAndGear,
  corruptions: new Map(CORRUPTIONS.map((c) => [c.name, lines(c.description)])),
  treasures: new Map(
    TREASURES.map((t) => {
      const a = t.advantage;
      const bonus =
        a &&
        `+${a.count} ${a.type} Advantage${a.count > 1 ? 's' : ''}${a.condition ? ` ${a.condition}` : ''}.`;
      return [t.name, lines(t.text, bonus)];
    }),
  ),
  questItems: new Map(QUEST_ITEMS.map((q) => [q.name, lines(q.effect)])),
  spells: new Map(SPELLS.map((s) => [s.name, lines(s.effect)])),
  companions: new Map(COMPANION_CARDS.map((c) => [c.name, lines(c.ability, c.advantage)])),
};

export const cardText = (list: CardList, name: string): string | undefined =>
  TEXT[list].get(name) || undefined;

/** A Monument's card, as headings and what they say. */
export function monumentText(id: string): { name: string; lines: [string, string][] } | undefined {
  const card = MONUMENT_CARDS_BY_ID[id];
  if (!card) return undefined;
  const said: [string, string | undefined][] = [
    ['Reinforce', card.reinforce1],
    ['Reinforce', card.reinforce2],
    ['Offering', card.offering],
    ['Always', card.special],
  ];
  return {
    name: card.name,
    lines: said.flatMap(([label, text]) => (text ? [[label, spellOut(text)]] : [])),
  };
}

export interface HeroSheet {
  bannerAction?: string;
  /** Active from the start. */
  printed: readonly Virtue[];
  /** In the order of the board's tiles. */
  tiles: readonly Virtue[];
  kingdom: Virtue;
}

export function heroSheet(heroId: string, kingdom: Kingdom): HeroSheet {
  const hero = HERO_BY_ID[heroId];
  const said = (v: Virtue): Virtue => ({ name: v.name, ability: spellOut(v.ability) });
  const side = (kingdom[0].toUpperCase() + kingdom.slice(1)) as keyof typeof KINGDOM_VIRTUES;
  return {
    bannerAction: hero?.bannerAction && spellOut(hero.bannerAction),
    printed: (hero?.defaultVirtues ?? []).map(said),
    tiles: (hero?.unlockableVirtues ?? []).map(said),
    kingdom: said(KINGDOM_VIRTUES[side]),
  };
}
