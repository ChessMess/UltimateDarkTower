// The official app's dungeon maps, resolved to bundler-emitted URLs. A glob for the reasons given
// in ../tokens/index.ts, and a subpath of its own because every app that imports it ships all
// 8 MB (see ../../CLAUDE.md on tree-shaking).
const modules = import.meta.glob('../../dungeon-maps/*.png', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
}) as Record<string, string>;

/** `DungeonLayout.id` in `ultimatedarktowerdata` → bundled URL, e.g. `'cave-1'`. */
export const dungeonMapUrls: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ''), url]),
);

// A glob that matches nothing returns `{}` silently: fail at import time instead, as tokens do.
if (Object.keys(dungeonMapUrls).length === 0) {
  throw new Error('@udtc/assets: the dungeon map glob matched no files (see ../tokens/index.ts).');
}
