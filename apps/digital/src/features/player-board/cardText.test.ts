import { describe, expect, it } from 'vitest';
import { HEROES } from '@/lib/udtData';
import { fullDeck, type DeckKey } from '@/session';
import { cardText, heroSheet, spellOut } from './cardText';
import { ITEM_OPTIONS } from './itemOptions';

describe('card text', () => {
  it('spells out the icons', () => {
    expect(spellOut('Spend to gain 1[S].')).toBe('Spend to gain 1 spirit.');
    expect(spellOut('you gain 6[W] or 1[W]')).toBe('you gain 6 warriors or 1 warrior');
    expect(spellOut('Spend any number of [C] to')).toBe('Spend any number of charges to');
  });

  it('exists, without codes, for every card and virtue a base game board can hold', () => {
    const picked = Object.entries(ITEM_OPTIONS).map(([list, o]) => [list, o.map((c) => c.value)]);
    const decks = (['treasures', 'potions', 'corruptions'] as DeckKey[]).map(
      (key) => [key, fullDeck(key)] as const,
    );
    for (const [list, names] of [...picked, ...decks]) {
      for (const value of names) {
        const text = cardText(list as Parameters<typeof cardText>[0], value);
        expect(text, `${list}: ${value}`).toBeTruthy();
        expect(text).not.toMatch(/\[[SWIC]\]/);
      }
    }
    for (const hero of HEROES.filter((h) => h.source === 'base')) {
      const sheet = heroSheet(hero.id, 'west');
      expect([sheet.printed.length, sheet.tiles.length]).toEqual([2, 3]);
      expect(sheet.bannerAction).toBeTruthy();
      expect(sheet.kingdom.name).toBe('Champion of the West');
    }
  });
});
