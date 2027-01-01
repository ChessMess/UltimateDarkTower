# Changelog

## 0.6.0

### Minor Changes

- 9c95d1d: Foe and adversary cards show their painting, in the list and on their own pages, and each painting links back to its card.
- e009050: The official app's board map, whole and cut into its 60 locations. `BOARD_MAP_PIECES` says where each piece goes, and the
  codex lights a location on the board on its page.
- 9c95d1d: `SEED_CONTROLS`: what a game seed decides, what it doesn't, and what changes when a game is resumed. The codex shows it as "What a seed controls".

### Patch Changes

- e22f3d5: Pictures for four more heroes: Relic Hunter, Spymaster, Archwright and Haunted Recluse. If you host the board's art
  yourself, add `heros/relic-hunter.png`, `heros/spymaster.png`, `heros/archwright.png` and `heros/haunted-recluse.png`.

  On the digital table, the new Hero pictures button in the Game menu shows heroes as pictures instead of coloured shields. A hero without
  a picture keeps the shield.

- Updated dependencies [bc27816]
- Updated dependencies [e22f3d5]
- Updated dependencies [e009050]
- Updated dependencies [9c95d1d]
  - @udtc/assets@0.6.0
  - ultimatedarktowerdata@3.4.0

## 0.5.0

### Minor Changes

- d9078b0: The official app's 18 dungeon maps, three for each dungeon type: `DUNGEON_LAYOUTS` says which rooms each has, how they join,
  where they are on the picture and which can be the entrance or exit. The codex shows each map with its rooms marked, and its
  home page has a plainer introduction.
- 90d66ef: The four expedition boards: `EXPEDITION_BOARDS` says which spaces each has, how they join, which paths are one-way, what the
  printed costs are and where each space is on the picture. The codex shows the boards, from photos of the printed ones.
- 79f2e60: More of Expeditions: how many of each reward card an expedition has (`copies`), what its path tokens cost (`PATH_TOKENS`),
  and the 30 Creeping Darkness corruptions, marked by `deck`. `CORRUPTIONS` now has 54 entries: filter by `source` for the
  cards in play. Also every hero's quote (`flavor`), `startingWarriors` for the Enlightened Ascetic, who starts with none, and
  the haggle die's faces (`HAGGLE_DIE`).

### Patch Changes

- ca946a9: The table says it is loading until the board can be seen, and the board's picture is a tenth of the size, so that comes sooner.
  It no longer counts the turns that remain, which was only an average, and says which month of six it is instead.
- Updated dependencies [90d66ef]
- Updated dependencies [d9078b0]
- Updated dependencies [90d66ef]
- Updated dependencies [79f2e60]
- Updated dependencies [90d66ef]
- Updated dependencies [ca946a9]
  - ultimatedarktowerdata@3.3.0
  - @udtc/assets@0.5.0

## 0.4.0

### Minor Changes

- 0d72ef9: The rulebooks' numbers are data now: `GAME_RULES` (setup and limits), `TURNS_PER_MONTH`, `REINFORCE_EFFECTS` (what each
  building gives) and `KINGDOMS`. Wands have their starting `charges`, and the hero and companion who break a limit say by how
  much. The digital table reads these instead of its own copies, and the codex shows them.

### Patch Changes

- Updated dependencies [0d72ef9]
- Updated dependencies [a8b5e7b]
  - ultimatedarktowerdata@3.2.0

## 0.3.2

### Patch Changes

- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
  - @udtc/assets@0.4.0
  - ultimatedarktowerdata@3.1.3

## 0.3.1

### Patch Changes

- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [9013020]
  - @udtc/assets@0.3.0
  - ultimatedarktowerdata@3.1.2

## 0.3.0

### Minor Changes

- 1e52939: Add the Expeditions heroes' virtues (Jocular Druid, Grizzled Mariner, Clever Tinkerer, Enlightened Ascetic) and the new `ALTERNATE_VIRTUES` / `ALTERNATE_CHAMPIONS` pools; the Codex lists both. Expeditions banner actions are not transcribed yet and stay absent. Expeditions is out, so hero, virtue and gear notes no longer call it unreleased.
- 56c495b: Add Expeditions rulebook data: new `EXPEDITIONS`/`EXPEDITION_BY_ID` (the four expedition boards and their site tokens) and `TORMENT_SETUP`; the Grizzled Mariner's banner action; the Gilded Alembic effect and the Aqua Vitae gear card (replacing `unnamed-gear-2`); the published neighbor-realm text on `NATIONS`; and an `Expeditions` box-inventory entry from the rulebook component list. The Codex lists the new datasets.

### Patch Changes

- Updated dependencies [1e52939]
- Updated dependencies [56c495b]
  - ultimatedarktowerdata@3.1.0

## 0.2.0

### Minor Changes

- c4b5e89: The Codex now browses the game **art** as well as the game data. New **Graphics** section at
  `#/art/<group>/<asset>`: board art, the full token roster, the tower model, the drum glyphs and
  the tower's 115-file sound library, read straight out of `@udtc/assets`.

  This absorbs what was briefly a standalone `apps/asset-browser` gallery at `/gallery`. It was the
  same app pointed at different data — same hash router, same shell, same `resolve.dedupe`
  invariant, same "registry is the app" design — so it is now one app at one URL with one design.

  **Two registries, deliberately not one.** `src/art.ts` sits beside `src/datasets.ts` rather than
  registering art as `Dataset` rows: art carries `kind`/`heavy`/`preview` and renders as media, and
  keeping it out of `DATASETS` is what keeps `TOTAL_ROWS` an honest claim about
  `ultimatedarktowerdata`. Everything else is shared — router, shell, sidebar, breadcrumbs, field
  lists — and art contributes only `art-`prefixed CSS.

  **Every sidebar section now collapses, and stays that way.** The shelf carries 11 headings once
  Graphics is in it, so each is a native `<details>` and the collapsed set is remembered in
  `localStorage` across reloads. New sections default to open.

  Also:

  - `src/art.test.ts` globs `packages/assets/**/*` and asserts the file list equals the
    registry's, so adding art turns these tests red until it is registered.
  - `search` and `art` are now guarded reserved route ids — a dataset claiming either would be
    silently unreachable. (`search` had been magic and unguarded since day one.)
  - The art palette is Codex's own warm paper, not the gallery's dark chrome. The one thing kept is
    the transparency checkerboard behind thumbnails — and it stays light in night mode by design,
    because the drum glyphs are near-black on transparency and a checkerboard that follows the page
    would swallow them. It also only draws behind images; audio and model tiles have no transparency
    to reveal.

- 5c04476: New app: **Tower Codex** — a browsable reference for everything
  `ultimatedarktowerdata` exports.

  Twenty-eight datasets, ~1,300 records: the identity rosters, the full card layer
  imported in `55dfad3` (foe/monument/companion cards, treasures, potions and
  gear, corruptions, quest items, quests, spells, nations), all 78 dungeon rooms
  and 32 caravan rooms, the 60 board locations with their adjacency graph and 212
  token spots, the flattened box inventory, the tower's 113 audio cues and light
  sequences, and the seed encoding tables.

  Each dataset gets a sortable table and a card view; records cross-link on the
  shared kebab-case ids — a foe reaches its printed card and its tower sound, a
  box component reaches the card that names it, a board location reaches its
  dungeon's room pool. Global search covers every record in one pass.

  Rows the source author could not fully observe are stamped `needs review` with
  their source note shown, and the home page reports the data's known gaps
  (6 flagged rows, 14 of 60 locations without an identified dungeon, 4 provisional
  Expeditions heroes) rather than leaving them buried in `open-questions.md`.

  A registry test asserts the app covers every export of `ultimatedarktowerdata`,
  so adding data there fails this app's tests until it is registered.

### Patch Changes

- ff21b00: Fix the blank page in production: dedupe `react`/`react-dom` in the Vite config.

  `@udtc/theme` is source-only and declares `react` as a **peer**, so pnpm gives it
  its own copy under `packages/creator-theme/node_modules/react` while the app
  resolves the workspace root copy. Without `resolve.dedupe` both were bundled,
  and `useTheme`'s `useSyncExternalStore` ran against the copy whose dispatcher
  was never set — the app threw
  `Cannot read properties of null (reading 'useSyncExternalStore')` on mount and
  rendered nothing.

  Every other React app here already sets this (`creator`, `player`, `digital`);
  the codex was the only one that didn't.

  Also adds `src/App.test.tsx`, which mounts the real `<App/>` through the real
  theme store and asserts registry content reaches the DOM. The existing suite
  checked the data and the data was fine, so a blank page passed every test. The
  new suite fails with all five cases when `dedupe` is removed, so it guards the
  actual regression rather than restating it. Test environment moves to `jsdom`
  for it.

- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [5f9deec]
- Updated dependencies [974549e]
- Updated dependencies [9046309]
  - @udtc/assets@0.2.0
  - ultimatedarktowerdata@3.0.0

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
