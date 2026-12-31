/**
 * What the cards and virtue tiles say, from `ultimatedarktowerdata`. Looked up by the stored name, so saves hold only
 * names. The text is © Restoration Games, shown with permission.
 */
import {
  COMPANION_CARDS,
  CORRUPTIONS,
  HERO_BY_ID,
  HEROES,
  KINGDOM_VIRTUES,
  MONUMENT_CARDS_BY_ID,
  POTIONS_AND_GEAR,
  QUEST_ITEMS,
  SPELLS,
  TREASURES,
  type Virtue,
} from '@/lib/udtData';
import type { DeckKey, Kingdom, ListKey, PlayerBoard, VirtueTile } from '@/session';

const ICONS: Record<string, string> = { S: 'spirit', W: 'warriors', I: 'influence', C: 'charges' };
/** The data writes the cards' icons as codes: `2[S]` is two spirit. */
export const spellOut = (text: string): string =>
  text.replace(/(\d*)\s?\[([SWIC])\]/g, (_, n: string, icon: string, at: number) => {
    const word = n === '1' ? ICONS[icon].replace(/s$/, '') : ICONS[icon];
    return n ? `${n} ${word}` : at ? ` ${word}` : word;
  });

/** A card's lines as one text, each ended before the next begins. */
const lines = (...parts: (string | undefined)[]) =>
  spellOut(
    parts
      .filter((p) => p !== undefined && p !== '')
      .join('\n')
      .replace(/([^.!?)])\n/g, '$1. ')
      .replace(/\n/g, ' '),
  );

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

const said = (v: Virtue): Virtue => ({ name: v.name, ability: spellOut(v.ability) });

export interface HeroSheet {
  bannerAction?: string;
  /** Active from the start. */
  printed: readonly Virtue[];
  /** In the order of the board's tiles. */
  tiles: readonly Virtue[];
  kingdom: Virtue;
}

/** What another hero's tile says. */
export function swappedVirtue({ from }: VirtueTile): Virtue | undefined {
  const virtue = from && HERO_BY_ID[from.heroId]?.unlockableVirtues?.[from.tile];
  return virtue && said(virtue);
}

/** The tiles of heroes who aren't in the game, less those somebody already has. */
export function virtuesOutside(boards: readonly PlayerBoard[]) {
  const taken = boards.flatMap((pb) => pb.virtues.hero.map((t) => t.from));
  return HEROES.filter((h) => !boards.some((pb) => pb.heroId === h.id)).flatMap((h) =>
    (h.unlockableVirtues ?? []).flatMap((v, tile) =>
      taken.some((t) => t?.heroId === h.id && t.tile === tile)
        ? []
        : [{ from: { heroId: h.id, tile }, hero: h.name, virtue: said(v) }],
    ),
  );
}

export function heroSheet(heroId: string, kingdom: Kingdom): HeroSheet {
  const hero = HERO_BY_ID[heroId];
  const side = (kingdom[0].toUpperCase() + kingdom.slice(1)) as keyof typeof KINGDOM_VIRTUES;
  return {
    bannerAction: hero?.bannerAction && spellOut(hero.bannerAction),
    printed: (hero?.defaultVirtues ?? []).map(said),
    tiles: (hero?.unlockableVirtues ?? []).map(said),
    kingdom: said(KINGDOM_VIRTUES[side]),
  };
}
