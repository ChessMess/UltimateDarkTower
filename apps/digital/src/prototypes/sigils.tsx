/** PROTOTYPE. A drawn device for each hero: only two of them have a picture in the shared art. */
import type { Kingdom } from '@/session';

export const KINGDOM_COLOR: Record<string, string> = {
  north: '#7fb0f2',
  east: '#c08df0',
  south: '#f0955a',
  west: '#5cc4ae',
};

/** On a 48×48 field, drawn in strokes. */
const DEVICE: Record<string, string> = {
  'brutal-warlord':
    'M14 37 33 11M15 11 34 37M28 8c7 0 11 4 11 10-5 0-9-1-12-4M20 8C13 8 9 12 9 18c5 0 9-1 12-4',
  'orphaned-scion': 'M10 34h28M10 34 8 15l9 8 7-13 7 13 9-8-2 19M24 27v.1M16 29v.1M32 29v.1',
  spymaster:
    'M6 24c5-9 11-13 18-13s13 4 18 13c-5 9-11 13-18 13S11 33 6 24ZM24 18v12M20 24h8M24 11V6M13 14 9 9M35 14l4-5',
  'relic-hunter':
    'M17 8h14M20 8v7c-6 3-9 7-9 13 0 8 6 12 13 12s13-4 13-12c0-6-3-10-9-13V8M12 25h24M13 32h22',
  'devious-swindler': 'M24 7a17 17 0 1 0 0 34 17 17 0 0 0 0-34ZM24 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  'relentless-warden': 'M13 40V20h-3v-9h6v4h5v-4h6v4h5v-4h6v9h-3v20ZM20 40v-8a4 4 0 0 1 8 0v8',
  'reverent-astromancer': 'M31 9a16 16 0 1 0 9 22A14 14 0 0 1 31 9ZM36 14v8M32 18h8',
  'undaunted-aegis':
    'M24 7c5 4 10 5 15 5 0 14-4 23-15 29C13 35 9 26 9 12c5 0 10-1 15-5ZM24 14v19M16 21h16',
  'jocular-druid':
    'M24 41V20M24 28c-9 0-14-6-14-15 9 0 14 6 14 15ZM24 23c0-8 5-14 14-14 0 9-5 14-14 14Z',
  'grizzled-mariner':
    'M24 15v26M24 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM15 21h18M9 28c1 8 7 13 15 13s14-5 15-13M9 28l-3 4M39 28l3 4',
  'clever-tinkerer':
    'M24 17a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M32 32l4 4M36 12l-4 4M16 32l-4 4',
  'enlightened-ascetic':
    'M24 38c-5-6-6-14 0-26 6 12 5 20 0 26ZM24 38c-9 0-15-5-17-14 7 0 12 3 14 8M24 38c9 0 15-5 17-14-7 0-12 3-14 8',
  archwright: 'M9 40V25a15 15 0 0 1 30 0v15h-8V26a7 7 0 0 0-14 0v14ZM21 10l3 8 3-8',
  'haunted-recluse': 'M18 40V22h12v18ZM24 22v-4M24 18c-4-3-3-7 0-11 3 4 4 8 0 11ZM12 40h24',
};
const SHIELD = 'M24 2c6 4 13 5 20 5 1 19-5 31-20 39C9 38 3 26 4 7c7 0 14-1 20-5Z';

export function Sigil({
  hero,
  kingdom,
  size = 40,
}: {
  hero: string;
  kingdom: Kingdom;
  size?: number;
}) {
  return (
    <svg className="sigil" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        d={SHIELD}
        fill={`color-mix(in oklab, ${KINGDOM_COLOR[kingdom]} 24%, #1a121d)`}
        stroke={KINGDOM_COLOR[kingdom]}
        strokeWidth="1.6"
      />
      <g transform="translate(8.4 7) scale(.65)">
        <path
          d={DEVICE[hero] ?? ''}
          fill="none"
          stroke="#f3e8d3"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** The same as a standing piece for the board. */
export function sigilToken(hero: string, kingdom: string): string {
  const c = KINGDOM_COLOR[kingdom] ?? '#ccc';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset=".55" stop-color="#241a2b"/><stop offset="1" stop-color="#130d17"/></linearGradient></defs><ellipse cx="32" cy="59" rx="19" ry="4.4" fill="#0c080f"/><path d="M14 57h36l-4-7H18z" fill="#1a121d" stroke="${c}" stroke-width="1.6"/><g transform="translate(6 0) scale(1.09)"><path d="${SHIELD}" fill="url(#g)" stroke="${c}" stroke-width="2.4"/><g transform="translate(8.4 7) scale(.65)"><path d="${DEVICE[hero] ?? ''}" fill="none" stroke="#fff6e2" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></g></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** What stands for a token that has no picture: a line drawing on a stone medallion. */
const MARKS: Record<string, [color: string, path: string]> = {
  'siege-tree': [
    '#7fd06a',
    'M24 42V24M24 33l-8-7M24 29l8-7M24 6c-6 0-9 4-9 8-5 1-7 5-6 9 1 5 6 6 9 5M24 6c6 0 9 4 9 8 5 1 7 5 6 9-1 5-6 6-9 5',
  ],
  'river-of-fire': [
    '#ff8a3c',
    'M24 42c-8 0-13-5-13-12 0-8 8-10 8-20 6 3 8 8 8 13 2-1 3-3 3-5 4 4 7 8 7 13 0 7-5 11-13 11ZM24 42c-4 0-5-3-5-5 0-4 5-5 5-9 3 3 6 5 6 9 0 3-2 5-6 5',
  ],
  ambush: ['#ff7088', 'M10 10l28 28M38 10 10 38M8 32l8 8M40 32l-8 8'],
  'power-skull': [
    '#d9a2ff',
    'M24 7c-9 0-15 6-15 14 0 6 3 8 5 10v7h20v-7c2-2 5-4 5-10 0-8-6-14-15-14ZM18 22h.1M30 22h.1M21 38v-5M27 38v-5',
  ],
  other: ['#74d6ea', 'M24 8 38 24 24 40 10 24Z'],
  quest: ['#ffc760', 'M14 8h20v30l-10-6-10 6ZM24 14v8M24 27h.1'],
  battlement: ['#ffc760', 'M9 40V14h6v6h6v-6h6v6h6v-6h6v26ZM20 40v-8h8v8'],
  'dungeon-cave': ['#b8c7dc', 'M6 40c2-18 8-30 18-30s16 12 18 30ZM17 40c0-9 3-14 7-14s7 5 7 14'],
  'dungeon-encampment': ['#b8c7dc', 'M24 9 6 40h36ZM24 9l3-4M24 22l-7 18M24 22l7 18'],
  'dungeon-fortress': ['#b8c7dc', 'M8 40V16h6v-6h6v6h8v-6h6v6h6v24ZM19 40V29h10v11'],
  'dungeon-ruins': ['#b8c7dc', 'M12 40V12h6v28M30 40V22h6v18M8 40h32M10 12h12M28 22l4-5'],
  'dungeon-shrine': ['#b8c7dc', 'M8 18 24 8l16 10ZM13 18v20M24 18v20M35 18v20M8 40h32'],
  'dungeon-tomb': ['#b8c7dc', 'M13 40V20a11 11 0 0 1 22 0v20ZM24 18v13M19 23h10M8 40h32'],
  'caravan-north': [
    '#7fb0f2',
    'M8 30V18c10-7 22-7 32 0v12ZM16 36a3 3 0 1 0 .1 0M33 36a3 3 0 1 0 .1 0M20 30V15M29 30V15',
  ],
  'caravan-east': [
    '#c08df0',
    'M8 30V18c10-7 22-7 32 0v12ZM16 36a3 3 0 1 0 .1 0M33 36a3 3 0 1 0 .1 0M20 30V15M29 30V15',
  ],
  'caravan-west': [
    '#5cc4ae',
    'M8 30V18c10-7 22-7 32 0v12ZM16 36a3 3 0 1 0 .1 0M33 36a3 3 0 1 0 .1 0M20 30V15M29 30V15',
  ],
};
export function markToken(id: string): string | null {
  const mark = MARKS[id];
  if (!mark) return null;
  const [c, d] = mark;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 64 64"><defs><radialGradient id="g" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#584a60"/><stop offset=".6" stop-color="#2a1f30"/><stop offset="1" stop-color="#150e19"/></radialGradient></defs><ellipse cx="32" cy="59" rx="17" ry="4" fill="#0c080f"/><path d="M20 58h24l-4-8H24z" fill="#1d1422"/><circle cx="32" cy="30" r="25" fill="url(#g)" stroke="${c}" stroke-width="3"/><circle cx="32" cy="30" r="21" fill="none" stroke="#fff" stroke-opacity=".18"/><g transform="translate(15.6 13.6) scale(.68)"><path d="${d}" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
