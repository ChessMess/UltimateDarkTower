/**
 * Builders for fresh sessions and their parts. Keeps default-construction in one place
 * so setup (PRD-04) and tests agree on base-game starting values.
 */
import { createDefaultTowerState } from 'ultimatedarktower';
import { foundationId } from '@/lib/monuments';
import { BOARD_LOCATIONS, GAME_RULES, HERO_BY_ID, HEROES } from '@/lib/udtData';
import { createDefaultBoardState, markerTokenId, skullTokenId } from 'ultimatedarktowerboard';
import { createDecks, dealStartingCards } from './decks';
import { createGuilds } from './guilds';
import { HERO_VIRTUE_COUNT } from './playerBoard';
import { drawSkull, plusPower, powerAt } from './supply';
import {
  GAME_SESSION_SCHEMA_VERSION,
  type ExpansionId,
  type GameConfig,
  type GameProgress,
  type GameSession,
  type Kingdom,
  type PlayerBoard,
  type TowerSlice,
} from './types';

/** App version stamped into exports so a recipient on an older build gets a clear message. */
export const APP_VERSION = '0.1.0';

/** Base-game starting resources (verified: rules.md / heroes.md). */
export const STARTING_WARRIORS = GAME_RULES.startingWarriors;
export const STARTING_SPIRIT = GAME_RULES.startingSpirit;

function newId(): string {
  // crypto.randomUUID exists in modern browsers and Node 18+.
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultConfig(): GameConfig {
  return {
    mode: 'cooperative',
    difficulty: 'Heroic',
    expansions: [],
    playerCount: 1,
    heroes: [],
    adversary: null,
    foes: { level2: null, level3: null, level4: null },
    mainGoal: '',
    autoPlaceSkulls: true,
  };
}

/** Starting skull count on each Sanctuary/Village (official-app setup, mirrored by hand). */
export const STARTING_SKULLS_PER_SANCTUARY_VILLAGE = GAME_RULES.startingSkullsPerBuilding;

export function createDefaultProgress(): GameProgress {
  return { month: 1, turn: 1, dismissedReminders: [] };
}

/** A calibrated default tower (no hardware in MVP, so present as calibrated). */
export function createDefaultTowerSlice(): TowerSlice {
  const state = createDefaultTowerState();
  state.drum.forEach((d) => {
    d.calibrated = true;
  });
  return { state, brokenSeals: [] };
}

/**
 * The Citadel location in a kingdom — a hero's home-kingdom starting space (FR-04.3).
 * "Citadel" is a `building` property of a named location, not a location named "Citadel"
 * (e.g. the north Citadel is "Radiant Mountains"). Returns undefined only if the data is
 * missing a kingdom's Citadel (shouldn't happen for the base board).
 */
export function homeCitadelFor(kingdom: Kingdom): string | undefined {
  return BOARD_LOCATIONS.find((l) => l.kingdom === kingdom && l.building === 'Citadel')?.name;
}

/** The heroes who can be chosen: the base game's, and those of the expansions in play. */
export const heroesIn = (expansions: readonly ExpansionId[]) =>
  HEROES.filter((h) => h.source === 'base' || expansions.some((e) => e === h.source));

export function createPlayerBoard(heroId: string, homeKingdom: Kingdom): PlayerBoard {
  return {
    heroId,
    homeKingdom,
    warriors: HERO_BY_ID[heroId]?.startingWarriors ?? STARTING_WARRIORS,
    spirit: STARTING_SPIRIT,
    corruptions: [],
    potions: [],
    treasures: [],
    gear: [],
    questItems: [],
    companions: [],
    virtues: {
      hero: Array.from({ length: HERO_VIRTUE_COUNT }, (_, i) => ({
        id: `hero-${i + 1}`,
        active: false,
      })),
      // The one tile that starts active, with the two printed virtues (rulebook, page 9).
      kingdom: { id: 'kingdom', active: true },
    },
  };
}

/**
 * A brand-new session from a config (FR-04.3): default calibrated tower, a board seeded
 * with the 16 buildings and each hero placed on their home-kingdom Citadel, and a player
 * board per configured hero with base-game starting resources.
 */
export function createNewGameSession(config: GameConfig, name?: string): GameSession {
  const now = new Date().toISOString();
  const board = createDefaultBoardState();
  for (const h of config.heroes) {
    const location = homeCitadelFor(h.homeKingdom);
    if (location) {
      board.tokens[h.heroId] = {
        id: h.heroId,
        typeId: 'hero',
        location,
        data: { owner: h.homeKingdom },
      };
    }
  }
  if (config.expansions?.includes('alliances') && config.powerSkulls)
    board.meta = { ...board.meta, powerInGame: config.powerSkulls };
  // `!== false` (not a truthy check): a pre-feature save has no `autoPlaceSkulls` key at
  // all, and `resetSession` rebuilds from that same stored config — undefined should still
  // default on, matching the wizard's "checked by default" behavior for a fresh game.
  if (config.autoPlaceSkulls !== false) {
    const { on, each } = config.startingSkulls ?? {
      on: ['Sanctuary', 'Village'],
      each: STARTING_SKULLS_PER_SANCTUARY_VILLAGE,
    };
    for (const l of BOARD_LOCATIONS) {
      if (!l.building || !on.includes(l.building)) continue;
      // A foundation isn't a building until it's built.
      if (config.monuments?.some((m) => m.location === l.name)) continue;
      const token = board.tokens[skullTokenId(l.name)];
      for (let i = 0; i < each; i++) {
        const kind = drawSkull(board, 0);
        token.n = (token.n ?? 0) + 1;
        if (kind !== 'plain')
          token.data = { ...token.data, power: plusPower(powerAt(board, l.name), { [kind]: 1 }) };
      }
    }
  }
  for (const { id, location } of config.monuments ?? []) {
    const marker = markerTokenId(location, foundationId(id));
    board.tokens[marker] = { id: marker, typeId: 'marker', location, art: foundationId(id) };
  }
  return dealStartingCards({
    schemaVersion: GAME_SESSION_SCHEMA_VERSION,
    meta: { id: newId(), name, createdAt: now, updatedAt: now, appVersion: APP_VERSION },
    config,
    progress: createDefaultProgress(),
    tower: createDefaultTowerSlice(),
    board,
    playerBoards: config.heroes.map((h) => createPlayerBoard(h.heroId, h.homeKingdom)),
    decks: createDecks(config.expansions),
    ...(config.expansions?.includes('alliances') && { guilds: createGuilds() }),
  });
}
