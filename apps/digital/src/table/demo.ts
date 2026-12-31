/** One fixed mid-game position to look at, for `?sample` on the dev server. */
import { useGameStore } from '@/state/gameStore';
import { createDefaultConfig, gainCard, type DeckKey } from '@/session';

export function loadDemo() {
  const s = useGameStore.getState();
  s.newGame({
    ...createDefaultConfig(),
    difficulty: 'Heroic',
    playerCount: 4,
    heroes: [
      { heroId: 'brutal-warlord', homeKingdom: 'north' },
      { heroId: 'orphaned-scion', homeKingdom: 'east' },
      { heroId: 'spymaster', homeKingdom: 'south' },
      { heroId: 'relic-hunter', homeKingdom: 'west' },
    ],
    adversary: 'gravemaw',
    foes: { level2: 'shadow-wolves', level3: 'frost-trolls', level4: 'dragons' },
    autoPlaceSkulls: false,
  });
  const g = useGameStore.getState();
  g.goToMonth(4);
  for (let i = 0; i < 4; i++) useGameStore.getState().advanceTurn();
  for (const [location, n] of Object.entries({
    "Egan's End": 3,
    'Upper Ice Fangs': 1,
    'Radiant Mountains': 1,
    'Greater Tombstones': 2,
    'Three Rivers': 1,
    'Southern Wastes': 2,
    'Sands of Madness': 1,
    Anza: 2,
    'Plains of Plovo': 3,
    Duwani: 4,
  }))
    g.addSkull(location, n, 'plain');
  g.placeHero('brutal-warlord', 'Upper Ice Fangs');
  g.placeHero('orphaned-scion', 'Copper Grove');
  g.placeHero('spymaster', 'The Emerald Expanse');
  g.placeHero('relic-hunter', 'Ash Hills');
  g.placeFoe('shadow-wolves-1', 'shadow-wolves', 'Big Sister');
  g.placeFoe('shadow-wolves-2', 'shadow-wolves', 'Pine Barrens');
  g.placeFoe('shadow-wolves-3', 'shadow-wolves', 'The Grass Sea');
  g.placeFoe('frost-trolls-1', 'frost-trolls', 'Rimeweald');
  g.placeFoe('frost-trolls-2', 'frost-trolls', 'Upper Ice Fangs');
  g.placeFoe('dragons-1', 'dragons', 'Bone Hills');
  g.placeFoe('dragons-2', 'dragons', 'The Emerald Expanse');
  g.placeFoe('shadow-wolves-4', 'shadow-wolves', 'The Emerald Expanse');
  g.setAdversary('gravemaw', 'Bleak Wastes');
  g.setLevelStatus(2, 'savage');
  g.setLevelStatus(3, 'lethal');
  g.setSpaceMarker('Lodestone Mountains', 'main-goal', true);
  g.setSpaceMarker("Ulamel's Hollow", 'adversary-quest', true);
  g.setSpaceMarker('Yellowpike', 'dungeon-tomb', true);
  for (const seal of [
    { level: 'top', side: 'north' },
    { level: 'middle', side: 'north' },
    { level: 'bottom', side: 'south' },
    { level: 'middle', side: 'east' },
    { level: 'top', side: 'west' },
  ] as const)
    if (
      !useGameStore
        .getState()
        .brokenSeals.some((b) => b.level === seal.level && b.side === seal.side)
    )
      g.breakSeal(seal);
  const boards: Record<string, Partial<import('@/session').PlayerBoard>> = {
    'brutal-warlord': {
      warriors: 14,
      spirit: 3,
      gear: ['Longswords', 'Leather Armor'],
      treasures: ['Spear of Atish', "Azkol's Idol"],
      potions: ['Potion of Dragon Teeth'],
      corruptions: ['Selfish'],
      companions: ['Hakan'],
      questItems: [],
    },
    'orphaned-scion': {
      warriors: 6,
      spirit: 7,
      gear: ['Trusted Maps'],
      treasures: ['Lamp of Hope'],
      potions: ['Potion of the Golden Sun', 'Potion of Purifying Breath'],
      corruptions: ['Tempted', 'Cursed'],
      questItems: ['Amulet of Hope'],
      companions: [],
    },
    spymaster: {
      warriors: 11,
      spirit: 2,
      gear: ['Dusky Cloaks', 'Blessed Scepters', 'Brass Talismans'],
      treasures: [],
      potions: [],
      corruptions: [],
      companions: ['Yana', 'Zaida'],
      questItems: [],
    },
    'relic-hunter': {
      warriors: 9,
      spirit: 4,
      gear: ['Trusted Maps'],
      treasures: ['Hallowed Reliquary', 'Necklace of Haggling', "Kamaria's Carpet"],
      potions: ["Potion of the Siren's Song"],
      corruptions: ['Uncertain'],
      companions: [],
      questItems: [],
    },
  };
  // Out of the decks, so that nobody holds a card the market is also showing.
  for (const [hero, board] of Object.entries(boards))
    for (const key of ['treasures', 'potions', 'corruptions'] as DeckKey[]) {
      for (const card of board[key] ?? [])
        useGameStore.getState().updateCards((s) => gainCard(s, key, hero, card));
      delete board[key];
    }
  for (const [hero, board] of Object.entries(boards))
    useGameStore.getState().updatePlayerBoard(hero, (pb) => ({
      ...pb,
      ...board,
      virtues: {
        hero: pb.virtues.hero.map((v, i) => ({
          ...v,
          active: i === 0 || (i === 1 && hero === 'brutal-warlord'),
        })),
        kingdom: { ...pb.virtues.kingdom, active: hero === 'brutal-warlord' },
      },
    }));
  // Two went in, fell out again, and wait for a building.
  for (let i = 0; i < 2; i++) useGameStore.getState().towerSource.dropSkull();
  useGameStore.getState().collectSkulls(2, { plain: ['south', 'west'] });
}
