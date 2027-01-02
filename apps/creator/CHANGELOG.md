# @udtc/creator

## 0.4.0

### Minor Changes

- bcf9a96: The Creator starts with "What do you want to make?" and can make foes: an official foe with its own name, pictures and tower sound, exported as one file.

### Patch Changes

- Updated dependencies [bcf9a96]
- Updated dependencies [2d64c78]
  - @udtc/adapters@0.5.0
  - @udtc/schema@0.5.0
  - @udtc/engine@0.3.2

## 0.3.5

### Patch Changes

- Updated dependencies [bc27816]
- Updated dependencies [e22f3d5]
- Updated dependencies [e009050]
- Updated dependencies [595bae3]
  - @udtc/assets@0.6.0
  - ultimatedarktowerboard@3.3.0

## 0.3.4

### Patch Changes

- Updated dependencies [d9078b0]
- Updated dependencies [90d66ef]
- Updated dependencies [ca946a9]
  - @udtc/assets@0.5.0

## 0.3.3

### Patch Changes

- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
  - @udtc/assets@0.4.0
  - ultimatedarktowerboard@3.2.0
  - @udtc/adapters@0.4.2

## 0.3.2

### Patch Changes

- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [94f504c]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [2334d89]
- Updated dependencies [94f504c]
- Updated dependencies [c761017]
- Updated dependencies [9013020]
  - @udtc/assets@0.3.0
  - ultimatedarktowerboard@3.1.0
  - @udtc/engine@0.3.1
  - ultimatedarktowerdisplay@2.1.0
  - @udtc/adapters@0.4.1

## 0.3.1

### Patch Changes

- 1b6be51: Add a **Help** link to the Creator's top bar. It opens the Creator guides on GitHub in a new tab, starting with the quick start for making scenarios with an AI.

## 0.3.0

### Minor Changes

- 6fc7ab0: The Creator offers its scenario tools to browser AI agents through WebMCP, when the browser supports it. An agent can create, read, edit, validate and simulate the open scenario with the same `creator_*` tools as the MCP server. Its edits appear on the canvas, each is one undo step, new nodes are placed under the graph instead of moving the author's layout, and it can't replace a scenario with unsaved changes or save or export. Browsers without WebMCP see no change. New guide: `docs/creator/ai-authoring.md`.

## 0.2.5

### Patch Changes

- 9b3f9d2: Build scenarios end to end with an AI. New tools keep a scenario **draft** on the server: `creator_new_scenario` (minimal valid scenario or a copy of the example), `creator_load_scenario`, `creator_get_scenario` (whole draft or a JSON Pointer), `creator_patch_scenario` (atomic JSON Patch, then dungeon rooms re-synced like the Creator, returning the new validation) and `creator_export_scenario` (refused until it validates). `creator_validate` and `creator_simulate` accept a `draftId` or a whole document. Drafts expire after 2 hours unused, at most 20 are kept, and a restart loses them. A `design_scenario` prompt walks through the loop. HTTP requests may now be up to 8 MiB, for scenarios with embedded art. The Creator's Import now auto-lays out a scenario when any node lacks a position, not only when none has one, so AI-added nodes don't stack in a row.
- 0d2c08a: Shared core for LLM scenario authoring. `@udtc/engine` exports `autoplay()` plus the simulator's
  default-input helpers (`defaultInputFor`, `isTerminal`, `AUTO_RUN_CAP`), and drops the stale,
  never-enforced `SUPPORTED_SCHEMA_RANGE`. `@udtc/schema` now owns `CURRENT_SCHEMA_VERSION` and
  `isSupportedSchemaVersion`. `@udtc/adapters` gains a `./tools` entry point (scaffold, dungeon-room
  sync, JSON Patch, the L4 engine check). The Creator and Player import these instead of keeping
  their own copies, with no behavior change except that new scenarios are now stamped with the
  current `ultimatedarktower` (7.1.3) and `ultimatedarktowerdata` (3.1.1) versions instead of
  6.0.0 and 1.0.0.
- Updated dependencies [9b3f9d2]
- Updated dependencies [0d2c08a]
- Updated dependencies [d406589]
- Updated dependencies [af5a4e0]
  - @udtc/adapters@0.4.0
  - @udtc/engine@0.3.0
  - @udtc/schema@0.4.0

## 0.2.4

### Patch Changes

- c4b5e89: Player, Digital, Creator and Game now resolve their game art from `@udtc/assets` through the
  bundler instead of keeping per-app copies in `public/assets/`.

  **Bug fix — quest markers no longer 404 in Player and Digital.** Their token trees were
  hand-copied and had drifted: `packages/board/example` shipped `tokens/quests/` and the `-token`
  adversary variants, but Player and Digital shipped neither, so `OFFICIAL_QUEST_ART` resolved to
  missing files and quest markers fell back to a plain gold disc. Both apps now carry all 84 token
  images from the single shared source.

  Sizes, per built `dist/`:

  | app     | before | after |
  | ------- | ------ | ----- |
  | Player  | 93 MB  | 74 MB |
  | Digital | 95 MB  | 76 MB |
  | Creator | 34 MB  | 13 MB |

  Creator's saving is the largest because it was emitting the full 22 MB board PNG transitively
  while its own code explicitly wants the downscaled 1400² backdrop; it now imports only that, via
  the dedicated `@udtc/assets/board-small` entry point.

- 6961078: Retire "raze"/"razed" as a synonym for "destroy"/"destroyed" throughout comments, schema
  `$comment` prose, test descriptions, and one user-visible string in the Building Types dialog
  ("skulls sit on it; the next one destroys it"). No behavior change — `skullCapacity` and the
  destroy rule are unchanged, this only standardizes the wording.
- Updated dependencies [a00cf63]
- Updated dependencies [99f396e]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [6961078]
- Updated dependencies [6961078]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [af416e7]
- Updated dependencies [23cfe9f]
- Updated dependencies [6961078]
- Updated dependencies [f41fd0c]
- Updated dependencies [f41fd0c]
- Updated dependencies [a00cf63]
- Updated dependencies [f41fd0c]
- Updated dependencies [23d4db8]
- Updated dependencies [6961078]
- Updated dependencies [5c900e4]
- Updated dependencies [af416e7]
  - @udtc/adapters@0.3.1
  - ultimatedarktowerboard@3.0.0
  - ultimatedarktowerdisplay@2.0.0
  - @udtc/assets@0.2.0
  - @udtc/engine@0.2.1
  - @udtc/schema@0.3.1
  - ultimatedarktower@7.1.2

## 0.2.3

### Patch Changes

- Updated dependencies [fba6490]
- Updated dependencies [33381f7]
  - ultimatedarktowerboard@2.0.0
  - ultimatedarktowerdisplay@1.0.2
  - @udtc/schema@0.3.0
  - @udtc/adapters@0.3.0

## 0.2.2

### Patch Changes

- Updated dependencies [cdf7f37]
- Updated dependencies [cdf7f37]
  - ultimatedarktower@7.0.0
  - ultimatedarktowerdisplay@1.0.0
  - ultimatedarktowerboard@1.0.0
  - @udtc/adapters@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies [0d06832]
- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktowerboard@0.4.0
  - ultimatedarktower@6.0.0
  - ultimatedarktowerdisplay@0.11.0
  - @udtc/adapters@0.2.1
