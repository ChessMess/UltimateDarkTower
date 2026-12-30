import { describe, expect, it } from 'vitest';
import type { BoardState } from 'ultimatedarktowerboard';
import { tollAt } from './powerSkulls';

describe('tollAt', () => {
  it('adds up every power skull at a space, and is empty without one', () => {
    const board = {
      tokens: { 'skull:Anza': { data: { power: { omen: 2, fire: 1 } } } },
    } as unknown as BoardState;
    expect(tollAt(board, 'Anza')).toMatch(/lose 1 influence ×2/);
    expect(tollAt(board, 'Anza')).toMatch(/lose 4 warriors/);
    expect(tollAt(board, 'Duwani')).toBe('');
  });
});
