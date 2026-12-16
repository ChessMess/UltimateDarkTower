// Editorial data for the landing page (docs/pages/index.html).
//
// This is the ONLY hand-maintained input for the page. Everything that can go
// stale — version, latest commit, npm-published state, docs/README links — is
// derived at build time by scripts/pages/build-landing.mjs from each package's
// package.json + git history + on-disk files. Edit titles/blurbs/order here.
//
//   dir      workspace path; keys into package.json + `git log` lookups.
//            Omit entirely for a component that isn't part of this repo — pair
//            with sourceUrl/docsUrl/demoUrl below, since there's no package.json
//            or on-disk docs/README to derive them from.
//   title    display name on the card
//   blurb    one-line description
//   demo     path under the Pages site (./<demo>/), or null if no live demo
//   demoUrl  full external URL for the primary Launch/Demo button, overriding
//            `demo` — use for a component hosted outside this Pages site
//   primaryLabel  override the primary button's text, instead of deriving it from
//            `category` ('Demo' for a library, 'Launch' for an app)
//   sourceUrl  override for the Source link, instead of deriving
//              `<repo>/tree/main/<dir>`
//   docsUrl  override for the Docs link, instead of deriving from `dir`/docs
//            or `dir`/README.md
//   glyph    one of the tower drum glyphs: battle | banner | cleanse | quest | reinforce
//            (accent icon on every card; the full tile for demo-less components)
//   image    screenshot in media/thumbs/<image>, or null to fall back to a glyph tile
//   alt      optional alt text; defaults to "<title> screenshot". Set it when the
//            image isn't a screenshot of the component (e.g. a concept diagram)
//   status   optional override of the auto-derived Alpha/Beta/Released label
//
// Status is auto-derived from the version: >=1.0 Released, 0.5–<1.0 Beta, <0.5 Alpha.
// Dir-less components have no version to derive from, so `status` is required.

export const repo = 'ChessMess/UltimateDarkTower';

export const site = {
  title: 'Ultimate Dark Tower',
  tagline:
    'A TypeScript ecosystem for Restoration Games’ Return to Dark Tower — one monorepo of libraries, renderers, and companion apps.',
};

export const components = [
  // ── Apps ───────────────────────────────────────────────────────────────
  {
    dir: 'apps/controller',
    title: 'Tower Controller',
    blurb:
      'Connect over Bluetooth and drive a real tower — rotate drums, light seals, play sounds. Includes a 3D emulator for hardware-free exploration.',
    category: 'app',
    demo: 'controller',
    glyph: 'reinforce',
    image: 'controller.jpg',
    status: 'released',
  },
  {
    dir: 'apps/creator',
    title: 'Scenario Creator',
    blurb:
      'Create custom Return To Dark Tower Scenarios with simple drag-n-drop! Build custom decks, dungeons, quests, rules, and events — or have an AI build one for you (see Docs). Design the game you want to play!',
    category: 'app',
    demo: 'creator',
    glyph: 'quest',
    image: 'creator.jpg',
  },
  {
    title: 'Hero Board Creator',
    blurb:
      'Design custom hero boards for Return to Dark Tower — pick virtues, corruptions, and treasures, then export straight to a printable PDF.',
    category: 'app',
    demoUrl: 'https://chessmess.github.io/board-game-creator/',
    sourceUrl: 'https://github.com/ChessMess/board-game-creator',
    docsUrl: 'https://github.com/ChessMess/board-game-creator/blob/main/README.md',
    glyph: 'banner',
    image: 'board-game-creator.jpg',
    status: 'released',
  },
  {
    dir: 'apps/player',
    title: 'Scenario Player',
    blurb:
      'Plays custom Return to Dark Tower scenarios! Scenarios authored with the creator come to life here in the player!',
    category: 'app',
    demo: 'player',
    glyph: 'battle',
    image: 'player.jpg',
  },
  {
    dir: 'apps/digital',
    title: 'Digital Play',
    blurb:
      'Wish you could play the game without having to set it up? Play Return to Dark Tower completely digitally with this! ',
    category: 'app',
    demo: 'digital',
    glyph: 'banner',
    image: 'digital.jpg',
    // Point "Docs" at the player setup guide rather than the auto-derived
    // apps/digital/docs tree — that folder holds PRDs for contributors, and the
    // person landing here wants to know how to drive this from the official app.
    docsUrl: './digital/connecting-the-official-app.html',
  },
  {
    dir: 'apps/seed',
    title: 'Seed Decoder',
    blurb: 'This utility app lets you decode Return to Dark Tower game seeds and tower state.',
    category: 'app',
    demo: 'seed',
    glyph: 'cleanse',
    image: 'seed.jpg',
  },
  {
    dir: 'apps/codex',
    title: 'Tower Codex',
    blurb:
      'Browse the whole Return to Dark Tower reference — every printed card face, the board, the rosters, the box contents, and every piece of game art and audio — searchable and cross-linked.',
    category: 'app',
    demo: 'codex',
    glyph: 'quest',
    // Drawn rather than captured, like mcp-server.jpg and game-data.jpg. Source and regeneration
    // steps live in scripts/pages/codex-thumb.html; it renders the same `quest` glyph named above,
    // so changing that field means re-rendering the thumbnail or the badge stops matching.
    image: 'codex.jpg',
    alt: 'The Return to Dark Tower tower and board, with the quest scroll glyph struck over it',
  },
  {
    dir: 'apps/sync',
    title: 'Dark Tower Sync',
    blurb: 'Browser client for the relay — mirror relayed commands onto your physical tower.',
    category: 'app',
    demo: 'sync',
    glyph: 'reinforce',
    image: 'sync.jpg',
  },
  {
    dir: 'apps/game',
    title: 'Tower Game',
    blurb:
      "The Tower's Challenge — an example web game: outguess the tower's glyph picks across six months to save the kingdom.",
    category: 'app',
    demo: 'game',
    glyph: 'battle',
    image: 'game.jpg',
    status: 'released',
  },
  {
    dir: 'apps/relay-cli',
    title: 'Relay CLI',
    blurb:
      'An always-on background service that connects your tower to the network — built for a Raspberry Pi, server, or Docker container with no screen attached.',
    category: 'app',
    demo: null,
    glyph: 'reinforce',
    image: null,
  },
  {
    dir: 'apps/relay-electron',
    title: 'Relay Console',
    blurb:
      'The point-and-click way to run a tower relay — pick a source, watch its status, and send manual commands without touching a terminal.',
    category: 'app',
    demo: null,
    glyph: 'battle',
    image: null,
  },
  {
    dir: 'apps/mcp-server',
    title: 'Tower MCP Server',
    blurb:
      'Point Claude, ChatGPT, or any MCP client at your tower — lights, sounds, drums, and seals, with the game rules bundled as context. No tower? It also builds Scenario Creator scenarios for you.',
    category: 'app',
    demo: null,
    glyph: 'cleanse',
    image: 'mcp-server.jpg',
    alt: 'Model Context Protocol — a hub wired to tools, files, APIs, and AI models',
  },
  {
    title: 'AI Coding Agents',
    blurb:
      'A GitHub Copilot custom agent for the ultimatedarktower API, plus a Claude/ChatGPT agent that drives a real tower through the MCP server.',
    category: 'app',
    demo: null,
    sourceUrl: 'https://github.com/ChessMess/UltimateDarkTower/tree/main/.github/agents',
    docsUrl: 'https://github.com/ChessMess/UltimateDarkTower/blob/main/docs/agents/README.md',
    glyph: 'quest',
    image: null,
    status: 'released',
  },

  // ── Libraries ──────────────────────────────────────────────────────────
  {
    dir: 'packages/core',
    title: 'Tower Core',
    blurb:
      'The TypeScript library that connects to a real tower over Bluetooth — rotate drums, light seals, play sounds, and track glyphs from your own app.',
    category: 'library',
    demo: 'controller',
    glyph: 'battle',
    image: 'ble-connection.png',
  },
  {
    dir: 'packages/display',
    title: 'Tower Display',
    blurb:
      "Turns your tower's live state into visuals — plain text, a 2D diagram, or a full 3D model, skull physics included.",
    category: 'library',
    demo: 'display',
    glyph: 'quest',
    image: 'display.jpg',
  },
  {
    dir: 'packages/board',
    title: 'Tower Board',
    blurb:
      'Renders the whole game board in 2D or 3D — heroes, foes, quest markers, and more — straight from a JSON game state.',
    category: 'library',
    demo: 'board',
    glyph: 'banner',
    image: 'board.jpg',
    status: 'beta',
  },
  {
    dir: 'packages/game-data',
    title: 'Tower Data',
    blurb:
      'Board locations, foes, heroes, monuments, and seed encode/decode — the canonical Return to Dark Tower reference data in strict TypeScript types.',
    category: 'library',
    // The Codex app is this library's demo — it browses every export. Same URL as
    // the Tower Codex card, so it carries the same 'Launch' label rather than the
    // 'Demo' a library would otherwise get.
    demo: 'codex',
    primaryLabel: 'Launch',
    glyph: 'banner',
    image: 'game-data.jpg',
    alt: 'The physical Return to Dark Tower board and expansions, with the reference data extracted from it overlaid as a graph',
  },
];
