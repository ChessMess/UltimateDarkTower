import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// This file sits directly under src/ on purpose: its directory is src/ under tsx/vitest and dist/
// in the esbuild bundle (everything lands in dist/index.js), and the build copies
// src/game-content to dist/game-content, so `game-content/...` resolves in both.
const here = dirname(fileURLToPath(import.meta.url));

// Never swallow a miss: returning placeholder text here shipped 8 silently-empty resources in
// v1.0.0.
export function loadAsset(relativePath: string): string {
  return readFileSync(join(here, relativePath), 'utf-8');
}

// Glyph SVGs come from @udtc/assets (the single source of game art). The build copies them to
// dist/glyphs; under tsx/vitest they're read from the package itself.
export function loadGlyphSvg(file: string): string {
  const built = join(here, 'glyphs', file);
  return readFileSync(
    existsSync(built) ? built : join(here, '../../../packages/assets/glyphs', file),
    'utf-8',
  );
}
