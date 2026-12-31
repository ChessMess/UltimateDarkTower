/**
 * Local re-export shim for the reference data this app consumes.
 *
 * As of v6.0.0 this data moved out of `ultimatedarktower` into `ultimatedarktowerdata` — a
 * zero-dependency package with no Bluetooth, exported flat (no more `data` / `seed`
 * namespaces). This shim exists so the rest of the app keeps importing these names
 * unchanged — just from here instead of directly from the data package.
 * (Tower-control symbols like `TowerState` / `createDefaultTowerState` are unchanged and
 * should still be imported directly from `'ultimatedarktower'`.)
 */
export {
  // Board geometry.
  BOARD_LOCATIONS,

  // The rulebooks' numbers and tables.
  type BoardKingdom,
  GAME_RULES,
  KINGDOMS,
  REINFORCE_EFFECTS,
  TURNS_PER_MONTH,

  // Hero roster.
  HEROES,
  HERO_BY_ID,

  // Foe status + foe/adversary metadata.
  FOES,
  FOE_BY_ID,
  FOE_BY_NAME,
  ADVERSARY_ROSTER,
  FOE_STATUSES,
  type FoeLevel,
  FOE_CARDS,

  // Box inventory (card names) — keyed by expansion name.
  EXPANSIONS,
  EXPANSION_PIECE_BY_ID,

  // What the cards and virtues say.
  type AdvantageType,
  COMPANION_CARDS,
  DUNGEON_ADVANTAGE,
  CORRUPTIONS,
  GUILD_BY_ID,
  GUILDS,
  type GuildId,
  KINGDOM_VIRTUES,
  MONUMENT_CARDS,
  MONUMENT_CARDS_BY_ID,
  POTIONS_AND_GEAR,
  QUEST_ITEMS,
  SPELLS,
  TREASURES,
  type Virtue,

  // Seed encode/decode.
  decodeSeed,
  createSeed,
  type Difficulty,
  type SeedConfig,

  // The action each glyph names, and where it starts.
  GLYPHS,

  // Firmware LED-sequence ids, as they appear in `TowerState.led_sequence`.
  TOWER_LIGHT_SEQUENCES,
} from 'ultimatedarktowerdata';
