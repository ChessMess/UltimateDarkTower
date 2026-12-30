import {
  BOARD_LOCATIONS,
  COMPANION_CARDS,
  EXPANSION_PIECE_BY_ID,
  GAME_RULES,
  GUILDS,
  HEROES,
  KINGDOMS,
  REINFORCE_EFFECTS,
  TREASURES,
} from '../src';

describe('rules', () => {
  test('cover the board', () => {
    expect(new Set(KINGDOMS)).toEqual(new Set(BOARD_LOCATIONS.map((l) => l.kingdom)));
    expect(new Set(REINFORCE_EFFECTS.map((r) => r.building))).toEqual(
      new Set(BOARD_LOCATIONS.flatMap((l) => l.building ?? [])),
    );
  });

  test('agree with the rosters and pieces', () => {
    for (const hero of HEROES)
      expect(hero.unlockableVirtues, hero.id).toHaveLength(GAME_RULES.heroVirtues);
    for (const guild of GUILDS)
      expect(COMPANION_CARDS.filter((c) => c.guild === guild.name)).toHaveLength(
        GAME_RULES.guildRanks - 1,
      );
    expect(EXPANSION_PIECE_BY_ID.offering.count).toBe(
      EXPANSION_PIECE_BY_ID.foundation.count * GAME_RULES.offeringsPerMonument,
    );
  });

  test('exceptions match what their cards say', () => {
    for (const t of TREASURES)
      expect(t.charges, t.id).toBe(
        t.text?.startsWith('When acquired:') ? Number(/(\d+)\[C\]/.exec(t.text)![1]) : undefined,
      );
    const aegis = HEROES.filter((h) => h.startingCorruptions || h.extraCorruptions);
    expect(aegis.map((h) => h.id)).toEqual(['undaunted-aegis']);
    expect(COMPANION_CARDS.filter((c) => c.extraTreasures).map((c) => c.id)).toEqual(['maxim']);
  });
});
