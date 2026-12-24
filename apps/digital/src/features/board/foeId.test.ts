import { describe, expect, it } from 'vitest';
import { nextFoeId } from './foeId';

describe('nextFoeId', () => {
  it('never names a foe already on the board, as after a reload', () => {
    expect(nextFoeId({}, 'oreks')).toBe('oreks-1');
    expect(nextFoeId({ 'oreks-1': {}, 'oreks-2': {} }, 'oreks')).toBe('oreks-3');
    expect(nextFoeId({ 'oreks-2': {} }, 'oreks')).toBe('oreks-1');
  });
});
