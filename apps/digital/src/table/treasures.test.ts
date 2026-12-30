import { describe, expect, it } from 'vitest';
import { TREASURES } from '@/lib/udtData';
import { FACES, seated, usedOnce } from './treasures';

describe('the market', () => {
  it('keeps each card in its place and deals the new one into the gap', () => {
    expect(seated([], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(seated(['a', 'b', 'c'], ['a', 'c', 'd'])).toEqual(['a', 'd', 'c']);
    expect(seated(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', 'c']);
    expect(seated(['a', 'b'], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  });
  it('knows a card that is spent from one that spends something else', () => {
    expect(TREASURES.filter((t) => usedOnce(t.text))).toHaveLength(12);
    for (const keeps of ["Kamaria's Carpet", 'Wand of Celerity', "Spymaster's Journal"])
      expect(FACES.get(keeps)!.once).toBe(false);
  });
  it('counts a scroll’s bonus only when it is spent', () => {
    expect([...FACES.values()].filter((f) => f.burst && f.bonus)).toHaveLength(4);
    expect(FACES.get('Lamp of Darkness')!.burst).toBe(false);
  });
  it('gives every card something to say', () => {
    for (const f of FACES.values()) expect(f.rule ?? f.bonus, f.name).toBeTruthy();
  });
});
