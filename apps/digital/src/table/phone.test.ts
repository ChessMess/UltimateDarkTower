import { expect, it } from 'vitest';
import { isPhone, phoneCanvas } from './phone';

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

it('warns on phones, held either way, and not on a small tablet', () => {
  expect([isPhone(390, 844), isPhone(932, 430)]).toEqual([true, true]);
  expect([isPhone(600, 960), isPhone(768, 1024)]).toEqual([false, false]);
});
