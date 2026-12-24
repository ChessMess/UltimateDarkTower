/**
 * What can lie on a space besides foes, heroes and skulls. A marker is saved as its `id`. Most have no picture, so
 * they are drawn here as a coloured disc with a word on it, which the 2D and 3D boards both show.
 */
import { tokenUrls } from '@udtc/assets/tokens';
import { MONUMENT_CARDS } from '@/lib/udtData';

interface Marker {
  id: string;
  name: string;
  /** A picture in the shared assets, or what to draw. */
  art: { file: string } | { word: string; color: string };
}

const drawn = (id: string, name: string, word: string, color: string): Marker => ({
  id,
  name,
  art: { word, color },
});
const pictured = (id: string, name: string, file: string): Marker => ({ id, name, art: { file } });
const dungeon = (id: string, name: string) => drawn(`dungeon-${id}`, name, name, '#475569');

/** A Monument's foundation is a marker until it's built. */
const FOUNDATION = 'foundation-';
/** Which Monument a marker is the foundation of. */
export const foundationOf = (id: string): string | undefined =>
  id.startsWith(FOUNDATION) ? id.slice(FOUNDATION.length) : undefined;
/** What fits on the token of each name. */
const SHORT: Record<string, string> = {
  'arch-of-the-golden-sun': 'Golden Sun',
  'cenotaph-of-the-first-prophet': 'Cenotaph',
  'colossus-of-bjorn': 'Colossus',
  'endless-necropolis': 'Necropolis',
  'moonstone-temple': 'Moonstone',
};

/** `covenant`: only offered in games with that expansion. */
export const MARKER_GROUPS: { label: string; covenant?: true; markers: Marker[] }[] = [
  {
    label: 'Quests',
    markers: [
      pictured('main-goal', 'Main goal', 'quests/main-goal.png'),
      pictured('adversary-quest', 'Adversary quest', 'quests/adversary-quest.png'),
      pictured('companion-quest', 'Companion quest', 'quests/companion-quest.png'),
      drawn('quest', 'Other quest', 'Quest', '#a16207'),
    ],
  },
  {
    label: 'Dungeons',
    markers: [
      dungeon('cave', 'Cave'),
      dungeon('encampment', 'Encampment'),
      dungeon('fortress', 'Fortress'),
      dungeon('ruins', 'Ruins'),
      dungeon('shrine', 'Shrine'),
      dungeon('tomb', 'Tomb'),
      drawn('caravan-north', 'Northern caravan', 'N caravan', '#1d4ed8'),
      drawn('caravan-east', 'Eastern caravan', 'E caravan', '#7e22ce'),
      drawn('caravan-west', 'Western caravan', 'W caravan', '#0f766e'),
    ],
  },
  {
    label: 'Special',
    markers: [
      pictured('wasteland', 'Wasteland', 'markers/wasteland-token.png'),
      drawn('siege-tree', 'Siege tree', 'Siege tree', '#15803d'),
      drawn('river-of-fire', 'River of fire (beside the river)', 'Fire', '#c2410c'),
      drawn('ambush', 'Ambush (a warrior)', 'Ambush', '#9f1239'),
      drawn('power-skull', 'Power skull', 'Power skull', '#111827'),
      drawn('other', 'Other token', 'Token', '#0891b2'),
    ],
  },
  {
    label: 'Covenant',
    covenant: true,
    markers: [
      drawn('quarry', 'Quarry (Relentless Warden)', 'Quarry', '#b45309'),
      drawn('protection', 'Protection', 'Protect', '#0369a1'),
    ],
  },
  {
    label: 'Monument foundations',
    covenant: true,
    markers: MONUMENT_CARDS.map((m) =>
      drawn(FOUNDATION + m.id, `${m.name} (${m.building})`, SHORT[m.id] ?? m.name, '#57534e'),
    ),
  },
];

const BY_ID = new Map(MARKER_GROUPS.flatMap((g) => g.markers).map((m) => [m.id, m]));

export const markerName = (id: string): string => BY_ID.get(id)?.name ?? id;

/** The picture for a marker, or null for one this table doesn't know. */
export function markerImage(id: string): string | null {
  const art = BY_ID.get(id)?.art;
  if (!art) return null;
  if ('file' in art) return tokenUrls[art.file] ?? null;
  const words = art.word.split(' ');
  const size = Math.min(34, 190 / Math.max(...words.map((w) => w.length)));
  const text = words
    .map((w, i) => `<text x="64" y="${64 + (i - (words.length - 1) / 2) * size}">${w}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><circle cx="64" cy="64" r="58" fill="${art.color}" stroke="#fff" stroke-width="6"/><g fill="#fff" font-family="sans-serif" font-weight="bold" font-size="${size}" text-anchor="middle" dominant-baseline="central">${text}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
