// The four Expeditions boards, resolved to bundler-emitted URLs. A glob for the reasons given
// in ../tokens/index.ts, and a subpath of its own because every app that imports it ships all
// 4 MB (see ../../CLAUDE.md on tree-shaking).
const modules = import.meta.glob('../../expedition-boards/*.jpg', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
}) as Record<string, string>;

/** `ExpeditionBoard.id` in `ultimatedarktowerdata` → bundled URL, e.g. `'umberwood'`. */
export const expeditionBoardUrls: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([path, url]) => [path.replace(/^.*\/|\.jpg$/g, ''), url]),
);

// A glob that matches nothing returns `{}` silently: fail at import time instead, as tokens do.
if (Object.keys(expeditionBoardUrls).length === 0) {
  throw new Error(
    '@udtc/assets: the expedition board glob matched no files (see ../tokens/index.ts).',
  );
}
