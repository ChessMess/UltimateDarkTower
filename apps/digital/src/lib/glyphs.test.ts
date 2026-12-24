import { expect, it } from 'vitest';
import { glyphsFacing } from './glyphs';

it('names the glyphs a side can see, as the drums turn', () => {
  const open = [
    { level: 'middle', side: 'north' },
    { level: 'middle', side: 'east' },
  ] as const;
  expect(glyphsFacing('north', [0, 0, 0], open)).toEqual(['Battle']);
  expect(glyphsFacing('north', [2, 1, 2], open)).toEqual([]);
  expect(glyphsFacing('east', [2, 1, 2], open)).toEqual(['Battle']);
  // Cleanse faces north too, behind a seal that's still on.
  expect(glyphsFacing('north', [0, 0, 0], [])).toEqual([]);
});
