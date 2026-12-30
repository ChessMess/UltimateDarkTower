/**
 * The single portable game object (PRD-04). One `GameSession` fully describes a game:
 * the manually-entered configuration (the official app does setup, so the player mirrors
 * it here), the tower state, the board state, the player boards, and progress. It is the
 * unit of save / load / export / import / share — `JSON.stringify` of this object is the
 * whole game.
 *
 * Tower & board state are plain JSON-serializable objects from the UDT libraries, so the
 * session needs no custom binary format (the tower's 20-byte packing is for BLE, not saves).
 */
import type { PowerCount } from './supply';
import type { TowerState } from 'ultimatedarktower';
import type { BoardState } from 'ultimatedarktowerboard';
import type { SkullPose } from 'ultimatedarktowerdisplay/physics';
import type { GuildId } from '@/lib/udtData';
import type { SealRef } from '@/sources/types';

/**
 * Bump on any breaking change to the shape; `deserializeSession` validates it.
 * v2 (PRD-03): `PlayerBoard` gained potions / treasures / gear / questItems /
 * companions / virtues — v1 saves lack those fields and are rejected on load.
 * v3: `board: BoardState` is now `ultimatedarktowerboard`'s 0.5.0 shape (one `tokens`
 * collection, replacing the `heroes`/`foes`/`buildings`/`spaceMarkers`/`questMarkers`
 * buckets) — not backward compatible. A v2 save is refused, not migrated (see
 * `state/gameStore.ts`'s `staleSession` — the app offers a download before it can be cleared).
 */
export const GAME_SESSION_SCHEMA_VERSION = 3;

export type GameMode = 'cooperative'; // 'competitive' is a future mode
export type Difficulty = 'Heroic' | 'Gritty';
export type Kingdom = 'north' | 'south' | 'east' | 'west';
/** As `ultimatedarktowerdata` names a card's or hero's `source`. */
export type ExpansionId = 'covenant' | 'alliances';

/** The official-app setup, entered by hand (FR-04.1). */
export interface GameConfig {
  mode: GameMode;
  difficulty: Difficulty;
  /** The expansions in play: their cards join the base game's decks, and their heroes can be chosen. */
  expansions: ExpansionId[];
  playerCount: number;
  heroes: { heroId: string; homeKingdom: Kingdom }[];
  adversary: string | null;
  foes: { level2: string | null; level3: string | null; level4: string | null };
  /** Not in the libs — free text in MVP (see PRD-04 open question). */
  mainGoal: string;
  /** Optional official seed; if present it pre-fills the rest at setup time. */
  seed?: string;
  /** Auto-place the official app's starting skulls (2 on each Sanctuary/Village) at setup. */
  autoPlaceSkulls: boolean;
  /** The buildings that start with skulls, and how many on each, where a companion app said. */
  startingSkulls?: { on: string[]; each: number };
  /** Alliances: how many of the 24 skulls are power skulls of each type, as the official app says. */
  powerSkulls?: PowerCount;
  /** Covenant: the foundations it starts with, where a companion app said. */
  monuments?: { id: string; location: string }[];
}

/** Where the game is in the 6-month cadence + UI progress markers. */
export interface GameProgress {
  month: number; // 1..6
  turn: number;
  activeHeroId?: string;
  dismissedReminders?: string[];
  /** What the companion app last said of each Monument: 0 not built, 1 built, 2 destroyed. */
  monuments?: Record<string, number>;
  /** Gear whose pile left the game: Isa's decree can take some. */
  gearGone?: string[];
  notes?: string;
}

/**
 * The tower slice = the `TowerState` plus broken seals. Seals are tracked *outside*
 * `TowerState` (like the `ultimatedarktower` library does — they aren't in the 19-byte
 * state), so the session captures both to round-trip the tower losslessly.
 */
export interface TowerSlice {
  state: TowerState;
  brokenSeals: SealRef[];
  /**
   * Where the skulls in the tower lie, as last seen at rest. Absent in saves from before it
   * existed; skulls it doesn't cover are dropped in from the top (`lib/skullSync`).
   */
  skulls?: SkullPose[];
}

/**
 * One virtue tile. Hero tiles and the kingdom tile both flip between an inactive and an
 * active side (rules.md: tiles start inactive side up; activate at a Citadel). What
 * each says comes from `features/player-board/cardText.ts`; `label` is an optional player note.
 */
export interface VirtueTile {
  /** Stable slot id: `hero-1`..`hero-3` or `kingdom`. */
  id: string;
  active: boolean;
  /** Out of the game: a striga's strike takes an active one. */
  gone?: boolean;
  /** Covenant's Cenotaph of the First Prophet swaps a tile for another hero's: whose, and which of their three. */
  from?: { heroId: string; tile: number };
  /** Optional player-entered name. */
  label?: string;
}

/**
 * Per-hero tracked state (PRD-03). UTDD is a player-owned tracker — it stores and shows
 * these values but enforces no costs or rules. Gear / treasures / quest items / companions
 * hold card *names* (picked from `features/player-board/itemOptions.ts`, which
 * derives them from `ultimatedarktowerdata`'s box inventory) — plain strings, so sessions
 * saved when these were free-text still load. What each
 * card and virtue says is in `cardText.ts`, not in the save.
 *
 * Pools (`warriors`/`spirit`) are simple counts; `treasures` (≤4)
 * and `gear` (≤6, "one of each of the 6 types") are capacity-limited labeled lists;
 * `virtues` are toggle tiles. See `playerBoard.ts` for the constants and transforms.
 */
export interface PlayerBoard {
  heroId: string;
  homeKingdom: Kingdom;
  warriors: number;
  spirit: number;
  /** Cards from the shuffled decks (`decks.ts`). At most 4 treasures; a 3rd corruption ends the game. */
  corruptions: string[];
  potions: string[];
  /** Spore tokens, in games against the Lingering Rot. */
  spores?: number;
  /** Covenant's blessings, a count: they are all alike. */
  blessings?: number;
  /** Alliances: the warriors kept on Omar's card. */
  omarWarriors?: number;
  /** The Reverent Astromancer's prepared spells and invocations. */
  spells?: string[];
  treasures: string[];
  /** Covenant's wands, by name, once their charges differ from what they start with (`chargesOn`). */
  charges?: Record<string, number>;
  /** Carried gear, capped at 6 (`GEAR_CAP`) — one of each of the six gear types. */
  gear: string[];
  questItems: string[];
  companions: string[];
  /** 3 hero virtue tiles + 1 kingdom virtue tile, each toggling active/inactive. */
  virtues: { hero: VirtueTile[]; kingdom: VirtueTile };
}

/** One shuffled deck. Only treasures have a face-up market, so `size` is 0 for the others. */
export interface Deck {
  /** Face down, top first. */
  draw: string[];
  market: string[];
  /** How many cards the market should hold. */
  size: number;
}
export type DeckKey = 'treasures' | 'potions' | 'corruptions';
export type Decks = Record<DeckKey, Deck>;

/** Alliances' guilds. */
export type { GuildId };
export interface GuildSeat {
  /** Set when the guild uses its harder B side. */
  side?: 'B';
  kingdom: Kingdom;
  /** 1 to 4. */
  rank: number;
  /** By name, those at ranks 2, 3 and 4; null once recruited. */
  companions: (string | null)[];
  /** Its hall was destroyed at some time. */
  fallen?: boolean;
}
export interface Guilds {
  /** One pool, shared by all heroes. */
  influence: number;
  seats: Record<GuildId, GuildSeat>;
}

export interface GameSessionMeta {
  id: string;
  name?: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  appVersion: string;
}

/** The one object that is the whole game (FR-04.4). */
export interface GameSession {
  schemaVersion: number;
  meta: GameSessionMeta;
  config: GameConfig;
  progress: GameProgress;
  tower: TowerSlice;
  board: BoardState;
  playerBoards: PlayerBoard[];
  /** Every loaded game has them: `withDecks` adds them to saves from before December 2026. */
  decks: Decks;
  /** Alliances only. `withGuilds` adds them to its saves from before there were any. */
  guilds?: Guilds;
}
