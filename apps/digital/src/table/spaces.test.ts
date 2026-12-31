import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { BOARD_LOCATIONS, BOARD_SPOTS } from 'ultimatedarktowerdata';

it('has every spot of a space on that space, clear of its edge', () => {
  const png = readFileSync(`${import.meta.dirname}/spaces.png`);
  const parts: Buffer[] = [];
  for (let i = 8; i < png.length; i += 12 + png.readUInt32BE(i))
    if (png.toString('latin1', i + 4, i + 8) === 'IDAT')
      parts.push(png.subarray(i + 8, i + 8 + png.readUInt32BE(i)));
  // Saved without row filters, three bytes a pixel, so the rows can be read as they are.
  const rows = inflateSync(Buffer.concat(parts));
  const side = png.readUInt32BE(16);
  expect(rows.length).toBe(side * (side * 3 + 1));
  for (const [i, { name }] of BOARD_LOCATIONS.entries())
    for (const { at } of BOARD_SPOTS[name]) {
      const row = Math.floor(at.y * side) * (side * 3 + 1);
      const pixel = row + 1 + Math.floor(at.x * side) * 3;
      expect(rows[row]).toBe(0);
      expect([name, rows[pixel], rows[pixel + 1] > 0]).toEqual([name, i + 1, true]);
    }
});
