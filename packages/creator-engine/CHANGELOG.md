# @udtc/engine

## 0.3.1

### Patch Changes

- 94f504c: A destroyed building takes all four of its skulls out of the game. The engine put the fourth back in the supply.

## 0.3.0

### Minor Changes

- 0d2c08a: Shared core for LLM scenario authoring. `@udtc/engine` exports `autoplay()` plus the simulator's
  default-input helpers (`defaultInputFor`, `isTerminal`, `AUTO_RUN_CAP`), and drops the stale,
  never-enforced `SUPPORTED_SCHEMA_RANGE`. `@udtc/schema` now owns `CURRENT_SCHEMA_VERSION` and
  `isSupportedSchemaVersion`. `@udtc/adapters` gains a `./tools` entry point (scaffold, dungeon-room
  sync, JSON Patch, the L4 engine check). The Creator and Player import these instead of keeping
  their own copies, with no behavior change except that new scenarios are now stamped with the
  current `ultimatedarktower` (7.1.3) and `ultimatedarktowerdata` (3.1.1) versions instead of
  6.0.0 and 1.0.0.
- af5a4e0: `creator_simulate` (and the engine's `autoplay()`) now also report what the player was shown: `prompts` lists the `ui.prompt` directives in play order (banners, reveals, and the choices the default inputs answered), the first 50 by default, and `promptCount` gives the total. An AI can now see that an authored banner or message actually appears during play.

## 0.2.1

### Patch Changes

- 6961078: Retire "raze"/"razed" as a synonym for "destroy"/"destroyed" throughout comments, schema
  `$comment` prose, test descriptions, and one user-visible string in the Building Types dialog
  ("skulls sit on it; the next one destroys it"). No behavior change — `skullCapacity` and the
  destroy rule are unchanged, this only standardizes the wording.
