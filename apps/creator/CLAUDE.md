# apps/creator (`@udtc/creator`) — the authoring app (private)

The Creator **authoring** app (visual node-graph editor, board designer, dungeon builder,
3D simulator). Product docs: `docs/creator/` (repo root:
`node-catalog.md`, `board-designer.md`, `save-load.md`).

## Canonical node catalog

**`src/types/index.ts` exports `NODE_KINDS` (the array literal) and `NodeKind`** — this is
the canonical node-catalog source that `scripts/creator/validate-node-catalog.mjs` parses
(run by root `pnpm validate:nodes`, part of `pnpm run ci`). That script cross-checks kind-set
equality against `packages/creator-schema`'s schema enum and `packages/creator-engine`'s
`EngineNode`, and checks `docs/creator/node-catalog.md` for drift. Edit `NODE_KINDS` and you
likely need to update the schema, the engine, and the catalog doc in lockstep.

The editor reads its vocabulary via `@udtc/adapters`' `getUDTReferenceLayer` (not direct
`ultimatedarktower*` imports) so "what the editor offers is exactly what validates."

## `@udtc/assets/board-small` — the designer backdrop, not shipped art

The Board Designer canvas draws the RtDT board under a cloned preset's spots. That backdrop is
a **downscaled 1400²/~480 KB JPEG**, not the real board image (4096²/22 MB, which the Player
loads for play from `@udtc/assets/board`). Spots are normalized `[0,1]` and the SVG stretches the
image to `imageInfo.width/height`, so a smaller backdrop annotates identically.

Both variants live in `packages/assets` now, not in each app's `public/`. Import the small one
**from its own subpath** — `@udtc/assets/board-small`, never `@udtc/assets/board`:

```ts
import { boardSmall } from '@udtc/assets/board-small';
```

They are separate modules precisely because there is no asset tree-shaking — Vite's `emitFile`
runs in `transform`, before tree-shaking, so when both lived in one module this app emitted the
22 MB PNG it explicitly does not want and its `dist/` went from 13 MB back to 34 MB.

Regenerate the downscale with:

```bash
sips -Z 1400 -s format jpeg -s formatOptions 60 \
  packages/assets/board/board.png --out packages/assets/board/board-small.jpg
```

A cloned board carries `imageRef: BUILTIN_BOARD_IMAGE_REF` (`'builtin:rtdt-board'`, from
`@udtc/adapters`) — a reserved value that is deliberately NOT a `library.resources.images` key.
Each consumer maps it to its own copy of the art (`resolveBoardArt` in `src/boards/shared.ts`
here, `resolveBoardImageUrl` in the Player). Anything counting art bytes must key off **stored**
art (`hasStoredArt`), never `imageRef` alone.

## Schema-version guard on load (refuse, don't migrate)

`store.loadScenario` (the one function every load path funnels through — file import, IndexedDB
open, sample-scenario load, and autosave-draft restore all call it) checks
`isSupportedSchemaVersion(doc.schemaVersion)` (`src/utils/schemaVersion.ts`,
`CURRENT_SCHEMA_VERSION`) **before** loading anything. A stale document sets `staleScenario`
instead of loading, and `App.tsx` shows `StaleScenarioDialog` (OK / Download a copy) rather than
half-loading a document whose shape this build can't read (schema 0.5.0's `spots` replacing
`anchors` is the first schema change this guard exists to catch). There is no migration path —
see `docs/creator/board-designer.md`'s "0.5.0 is not backward compatible" note.

## WebMCP (`src/webmcp.ts`)

`registerWebMcpTools()` (called once from `App.tsx`) registers the shared `creator_*` definitions
from `@udtc/adapters/tools` with `window.toolManager` (WebMCP CG draft, 14 Dec 2026); browsers
without it get a no-op. "The draft" is the live document: tools take no `draftId`, patches commit
through `store.applyAgentDoc` (one undo step; unpositioned nodes placed under the graph), and
new/load go through the Import path but refuse while `isDirty`. Export is deliberately not
exposed. Change tool behavior in the core, not here, so the MCP server and the tab stay identical.
User guide: `docs/creator/ai-authoring.md`.

## Vite boot gotcha (`os.platform is not a function`) — historical, fixed upstream

`vite.config.ts`'s `optimizeDeps.include` pre-bundles the linked `@udtc/engine`/`@udtc/schema`/
`@udtc/adapters` workspace libs so their `file:` links resolve cleanly in dev.
`ultimatedarktower` no longer needs an alias or a slot in that list: since core v7.0.0 it ships
a `browser` export condition (`dist/browser/index.mjs`, no `createRequire`/noble banner) that
Vite resolves directly, so the old guarded `require('@stoprocent/noble')` never gets hoisted
into an eager import. Same fix applies to `apps/digital`, `apps/player`, and `apps/sync`.

## Build & test

`predev`/`pretest` rebuild `@udtc/engine` first (build-order). App-local `ci` =
`lint && typecheck && test && build` (narrower than root `pnpm ci`). `test` =
`vitest run --passWithNoTests` (jsdom). Same six `@udtc/*` deps as `apps/player` — the
author/play split is purely in `src/`, not the dependency graph.
