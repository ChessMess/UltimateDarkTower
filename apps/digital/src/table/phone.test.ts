import { expect, it } from 'vitest';
import { phoneCanvas } from './phone';

it('gives phones a tablet-sized canvas, and leaves tablets alone', () => {
  expect(phoneCanvas(390, 844, true)).toBe(768);
  // iOS reports the upright size however the phone is held.
  expect(phoneCanvas(390, 844, false)).toBe(phoneCanvas(844, 390, false));
  // Tall enough for the layout even with the browser's bars showing.
  const width = phoneCanvas(844, 390, false)!;
  expect((width / 844) * 335).toBeGreaterThan(620);
  expect(phoneCanvas(600, 960, true)).toBe(768);
  expect(phoneCanvas(744, 1133, true)).toBeNull();
  expect(phoneCanvas(1440, 900, false)).toBeNull();
});
