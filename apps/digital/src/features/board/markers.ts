/**
 * What can lie on a space besides foes, heroes and skulls. A marker is saved as its `id`. Most have no picture, so
 * they are drawn here as a coloured disc with initials on it, and the boards write the name beside it.
 */
import { tokenUrls } from '@udtc/assets/tokens';
import { foundationId } from '@/lib/monuments';
import { MONUMENT_CARDS } from '@/lib/udtData';
import type { ExpansionId } from '@/session';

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

/** What fits beside the token of each name. */
const SHORT: Record<string, string> = {
  'arch-of-the-golden-sun': 'Golden Sun',
  'cenotaph-of-the-first-prophet': 'Cenotaph',
  'colossus-of-bjorn': 'Colossus',
  'endless-necropolis': 'Necropolis',
  'moonstone-temple': 'Moonstone',
};

/** `only`: just offered in games with that expansion. */
export const MARKER_GROUPS: { label: string; only?: ExpansionId; markers: Marker[] }[] = [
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
    label: 'Alliances',
    only: 'alliances',
    markers: [
      pictured('guild-quest', 'Guild quest', 'quests/guild-quest.png'),
      drawn('battlement', 'Battlement (Archwright)', 'Battlement', '#a16207'),
    ],
  },
  {
    label: 'Covenant',
    only: 'covenant',
    markers: [
      drawn('quarry', 'Quarry (Relentless Warden)', 'Quarry', '#b45309'),
      drawn('protection', 'Protection', 'Protect', '#0369a1'),
    ],
  },
  {
    label: 'Monument foundations',
    only: 'covenant',
    markers: MONUMENT_CARDS.map((m) =>
      drawn(foundationId(m.id), `${m.name} (${m.building})`, SHORT[m.id] ?? m.name, '#57534e'),
    ),
  },
];

const BY_ID = new Map(MARKER_GROUPS.flatMap((g) => g.markers).map((m) => [m.id, m]));

export const isMarker = (id: string): boolean => BY_ID.has(id);

export const markerName = (id: string): string => BY_ID.get(id)?.name ?? id;

/** The name to write beside a marker: the ones with a picture speak for themselves. */
export function markerLabel(id: string): string | null {
  const art = BY_ID.get(id)?.art;
  return art && 'word' in art ? art.word : null;
}

/** The picture for a marker, or null for one this table doesn't know. */
export function markerImage(id: string): string | null {
  const art = BY_ID.get(id)?.art;
  if (!art) return null;
  if ('file' in art) return tokenUrls[art.file] ?? null;
  const initials = art.word
    .split(' ')
    .map((w) => w[0].toUpperCase())
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><circle cx="64" cy="64" r="58" fill="${art.color}" stroke="#fff" stroke-width="6"/><text x="64" y="68" fill="#fff" font-family="sans-serif" font-weight="bold" font-size="60" text-anchor="middle" dominant-baseline="central">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
