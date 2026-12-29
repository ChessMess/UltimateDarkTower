/** PROTOTYPE 3. What a treasure or gear card shows: a drawn emblem, its bonus, its rule, and whether it's used once. */
import { spellOut } from '@/features/player-board/cardText';
import { POTIONS_AND_GEAR, TREASURES } from '@/lib/udtData';

export interface Face {
  name: string;
  rule?: string;
  bonus?: { count: number; type: string; condition?: string };
  /** Spent and gone, as against one that says "spend" of something else. */
  once: boolean;
  /** Its bonus comes only when it's spent. */
  burst?: boolean;
  shape: string;
}

/** On a 48×48 field, drawn in strokes. The first word that is in the name decides. */
const SHAPES: [words: RegExp, path: string][] = [
  [
    /scroll/i,
    'M14 9h22a4 4 0 0 1 0 8h-4v18a5 5 0 0 1-5 5H12a4 4 0 0 0 4-5V13a4 4 0 0 0-8 0v4h8M21 22h7M21 28h7',
  ],
  [
    /wand|staff|scepter/i,
    'M12 40 31 17M34 5l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM15 12v6M12 15h6M38 29v6M35 32h6',
  ],
  [
    /lamp/i,
    'M9 25h21c5 0 8-3 10-8 1 9-4 17-14 17H20C13 34 9 31 9 25ZM30 25l-3-6H15l-3 6M21 19v-3M15 40h16M20 34l-2 6M26 34l2 6M40 13c-2-3 1-4 0-8',
  ],
  [/ring|necklace/i, 'M24 18a12 12 0 1 0 .1 0ZM24 5l6 5-6 8-6-8ZM18 10h12'],
  [
    /crown|circlet|diadem/i,
    'M8 35 6 15l10 8 8-14 8 14 10-8-2 20ZM8 40h32M24 28v.1M16 30v.1M32 30v.1',
  ],
  [/banner|standard/i, 'M12 43V5M12 8h26l-6 9 6 9H12M20 14v6M26 14v6'],
  [/bow/i, 'M14 6c18 5 23 16 20 36M14 6l20 36M8 34 34 16M34 16l-8 1M34 16l-4 7M8 34l1-6M8 34l6 0'],
  [/axe/i, 'M14 43 31 8M25 7c8-3 15 0 17 8-5-2-9-1-12 4ZM21 16c-7-1-12 3-12 10 4-3 8-3 11 0'],
  [/mace|hammer|sledge/i, 'M10 42 25 24M21 13l14 14 7-7L28 6ZM24 10l14 14'],
  [/chakram/i, 'M24 7a17 17 0 1 0 .1 0ZM24 15a9 9 0 1 0 .1 0ZM24 7V2M24 46v-5M7 24H2M46 24h-5'],
  [/spear|blade/i, 'M10 42 31 17M28 14l6 6M42 5c-7 1-12 4-14 9l6 6c5-2 7-7 8-15Z'],
  [
    /shield|wall|plate|vambrace/i,
    'M24 5c5 4 10 5 16 5 0 15-5 25-16 32C13 35 8 25 8 10c6 0 11-1 16-5ZM24 11v24M12 21h24',
  ],
  [
    /cloak|robes|vestments/i,
    'M18 7h12l3 6 7 28H8l7-28ZM18 7l6 9 6-9M24 16v25M16 33l2-12M32 33l-2-12',
  ],
  [
    /cauldron/i,
    'M8 17h32M11 17c-4 12 2 22 13 22s17-10 13-22M16 38l-3 5M32 38l3 5M18 11c-2-3 2-4 0-7M27 11c-2-3 2-4 0-7',
  ],
  [
    /flask|flagon|ichor|tears/i,
    'M19 6h10M21 6v11C13 21 9 26 9 32c0 7 6 10 15 10s15-3 15-10c0-6-4-11-12-15V6M10 30c9-4 18 4 28 0',
  ],
  [/goblet|ewer/i, 'M13 7h22c0 12-3 18-11 20C16 25 13 19 13 7ZM24 27v11M15 41h18M14 14h20'],
  [
    /grimoire|journal/i,
    'M10 9c6-2 11-1 14 3 3-4 8-5 14-3v29c-6-2-11-1-14 3-3-4-8-5-14-3ZM24 12v29M15 17h4M15 23h4M29 17h4M29 23h4',
  ],
  [/opal|stone/i, 'M14 8h20l8 11-18 23L6 19ZM6 19h36M14 8l5 11 5 23 5-23 5-11'],
  [
    /amulet|charm|effigy|talisman/i,
    'M10 5c1 9 6 14 14 14s13-5 14-14M24 19l9 9-9 14-9-14ZM15 28h18',
  ],
  [/horn/i, 'M40 7c1 17-10 31-29 31-4 0-5-6-1-7C23 30 31 21 33 8ZM33 8l7-1M13 31l2 7M22 28l4 6'],
  [
    /bell/i,
    'M24 8c-8 0-11 6-11 14 0 7-2 9-5 12h32c-3-3-5-5-5-12 0-8-3-14-11-14ZM24 8V4M20 38a4 4 0 0 0 8 0',
  ],
  [
    /coffer|chest|reliquary/i,
    'M7 21c0-8 4-12 10-12h14c6 0 10 4 10 12v18H7ZM7 23h34M21 19h6v9h-6ZM14 9v14M34 9v14',
  ],
  [
    /carpet/i,
    'M6 30c8-6 12 4 20-2s9 0 16-4l-5-11c-6 4-9-2-16 3s-11-1-17 3ZM6 30l-2 6M12 29v6M42 24l3 5M36 26l2 5',
  ],
  [/tent/i, 'M24 9 6 40h36ZM24 9V4l7 3-7 2M24 20l-7 20M24 20l7 20'],
  [/hound/i, 'M11 9l7 7h9l8-6v13l6 5-3 6h-9l-4 8H14c1-9-4-14-3-33ZM28 22v.1M34 34v-3'],
  [
    /acorn|white oak/i,
    'M10 19c0-7 6-10 14-10s14 3 14 10ZM13 19c0 12 5 18 11 22 6-4 11-10 11-22M24 9V4',
  ],
  [
    /brazier|incense/i,
    'M10 25h28c-1 7-5 11-14 11S11 32 10 25ZM17 36l-3 7M31 36l3 7M24 21c-6-3-5-8 0-16 5 8 6 13 0 16',
  ],
  [
    /teeth|snares/i,
    'M6 15c12-6 24-6 36 0M10 14l3 12 5-14M20 11l4 15 4-15M30 12l5 14 3-12M8 36c11 5 21 5 32 0M14 38l3-7 3 8M28 39l3-8 3 7',
  ],
  [/idol|whisper/i, 'M14 9h20l3 14-5 18H16l-5-18ZM17 21h5M26 21h5M20 32h8M24 24v4'],
  [/armor|garb/i, 'M16 8 7 13l4 9 3-1v19h20V21l3 1 4-9-9-5c-3 5-13 5-16 0ZM24 14v26'],
  [/map/i, 'M7 12l11-4 12 5 11-4v27l-11 4-12-5-11 4ZM18 8v27M30 13v27'],
  [/sword/i, 'M39 5 18 28M39 5l-3 9-14 18M12 24l12 12M17 31 8 40M6 38l4 4'],
];
const OTHER = 'M14 8h20l8 11-18 23L6 19ZM6 19h36';
const shapeOf = (name: string) => SHAPES.find(([words]) => words.test(name))?.[1] ?? OTHER;

/** "Spend to…", "Spend when…", "may spend this…": the card goes. Spending spirit, charges or potions keeps it. */
export const usedOnce = (text = '') => /(^|\. |may )spend (to|instead|when|this)\b/i.test(text);
/** A scroll's bonus is in its words. */
const inWords = (text = '') => {
  const m = /\+(\d+) (\w+) Advantages?/.exec(text);
  return m ? { count: Number(m[1]), type: m[2] } : undefined;
};

export const FACES = new Map<string, Face>([
  ...TREASURES.map((t): [string, Face] => [
    t.name,
    {
      name: t.name,
      rule: t.text && spellOut(t.text),
      bonus: t.advantage ?? inWords(t.text),
      once: usedOnce(t.text),
      burst: !t.advantage && usedOnce(t.text),
      shape: shapeOf(t.name),
    },
  ]),
  ...POTIONS_AND_GEAR.filter((g) => g.kind === 'gear').map((g): [string, Face] => [
    g.name,
    {
      name: g.name,
      // Most say only their bonus, which is shown by itself.
      rule: inWords(g.effect) ? undefined : g.effect && spellOut(g.effect),
      bonus: inWords(g.effect),
      once: false,
      shape: shapeOf(g.name),
    },
  ]),
]);
/** How many of a gear card the box has. */
export const gearCount = (name: string) =>
  POTIONS_AND_GEAR.find((g) => g.kind === 'gear' && g.name === name)?.count ?? 0;

/** Where each card lies: those still there keep their place, and new ones fill the gaps. */
export function seated(before: readonly string[], market: readonly string[]): string[] {
  const fresh = market.filter((c) => !before.includes(c));
  const kept = before.map((c) => (market.includes(c) ? c : fresh.shift()));
  return [...kept.filter((c): c is string => c !== undefined), ...fresh];
}
