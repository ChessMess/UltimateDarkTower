// The official app's board map, whole and cut into its 60 locations, resolved to bundler-emitted
// URLs. A glob for the reasons given in ../tokens/index.ts, and a subpath of its own because every
// app that imports it ships all 1.6 MB (see ../../CLAUDE.md on tree-shaking).
const modules = import.meta.glob('../../board-map/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
}) as Record<string, string>;

const { whole, ...pieces } = Object.fromEntries(
  Object.entries(modules).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url]),
);

// A glob that matches nothing returns `{}` silently: fail at import time instead, as tokens do.
if (!whole || Object.keys(pieces).length === 0) {
  throw new Error('@udtc/assets: the board map glob matched no files (see ../tokens/index.ts).');
}

export const boardMapWhole: string = whole;

/** `BOARD_MAP_PIECES[name].id` in `ultimatedarktowerdata` → bundled URL, e.g. `'bone-hills'`. */
export const boardMapPieceUrls: Record<string, string> = pieces;
