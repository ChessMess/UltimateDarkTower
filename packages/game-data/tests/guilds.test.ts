import { COMPANION_CARDS } from '../src/companionCards';
import { GUILD_BY_ID, GUILDS } from '../src/guilds';
import { NATIONS } from '../src/nations';

describe('GUILDS', () => {
  const names = GUILDS.map((g) => g.name).sort();

  test('four guilds, each with a hall of its own kind and four effects a side', () => {
    expect(new Set(GUILDS.map((g) => g.building)).size).toBe(4);
    for (const g of GUILDS) {
      expect(GUILD_BY_ID[g.id]).toBe(g);
      expect(new Set([...g.effects.A, ...g.effects.B]).size).toBe(8);
    }
  });

  test('named as the companions and nations name them', () => {
    const guilds = COMPANION_CARDS.flatMap((c) => c.guild ?? []);
    expect([...new Set(guilds)].sort()).toEqual(names);
    expect(NATIONS.map((n) => n.guild).sort()).toEqual(names);
  });
});
