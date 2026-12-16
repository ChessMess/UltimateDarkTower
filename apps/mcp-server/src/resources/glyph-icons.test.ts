import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLYPH_ICONS } from './index.js';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = join(pkgRoot, '../../packages/assets/glyphs');
const built = join(pkgRoot, 'dist/glyphs');

// Same trap as game-content: the SVGs live outside this package, so only the build copy puts them
// in the tarball. Assert against dist/, which is what the published server reads.
describe('glyph icon resources', () => {
  it('copies every registered glyph SVG into dist/glyphs', () => {
    expect(existsSync(built), `${built} is missing; build first`).toBe(true);
    for (const g of GLYPH_ICONS) {
      const svg = readFileSync(join(built, g.file), 'utf-8');
      expect(svg).toContain('<svg');
      expect(svg).toBe(readFileSync(join(source, g.file), 'utf-8'));
    }
  });
});
