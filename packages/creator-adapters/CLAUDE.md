# packages/creator-adapters (`@udtc/adapters`) — Creator ↔ UDT hub

The integration seam binding the Creator subsystem to the base `ultimatedarktower*`
ecosystem. The **only** `@udtc/*` package with workspace deps reaching outside the Creator
scope (core, game-data, display, board) plus `@udtc/engine` + `@udtc/schema`.

## What lives here

- **The L2 and L3 validation tiers** (L1 is in `@udtc/schema`): `validate-refs.ts` (L2 —
  id/reference resolution against the pinned UDT roster) and `validate-graph.ts` (L3 — graph
  reachability, annotation-node exemptions, dungeon structural rules).
- `resolver.ts` (id→entity lookups injected into `engine.init()`), `udt.ts` (reference-data
  layer, sourced from `ultimatedarktowerdata` post-v6), `display.ts`, and `relay-client.ts`
  (Player↔Relay WS client, modes `'stub'`/`'ws'`).
- `board.ts` lazily `import()`s `ultimatedarktowerboard` because board needs
  `ultimatedarktower >= 5.0.0` at module init.

## `@udtc/adapters/tools` — the shared tool core (no three.js)

`src/tools/` is the host-agnostic core behind the MCP server's creator tools and the Creator's
WebMCP tools: `scaffoldScenario`, dungeon-room node sync, JSON Patch/Pointer, `l4EngineCheck`,
plus re-exports of validation and the reference layer. `definitions.ts` holds the creator tool
definitions (`{name, title, description, inputSchema, outputSchema, annotations, takesDoc, run}`,
plain JSON Schema) that every host registers; the `doc` field says where the scenario comes
from (none, inline, the draft, or either) and the host passes it as `run`'s second argument.
`returnsDoc` tools return `{doc, result}`. `edit.ts` is the one edit pipeline (patch, then
dungeon sync, then layout positions merged) and `needsAutoLayout`, the Creator's import rule. The Creator's `utils/scaffold.ts` and
`dungeons/dungeonNodes.ts`, and the Player's L4 check, import from here.

**Never import `display.ts`, `board.ts` or the `.` barrel from `src/tools/`.** The MCP server
bundles this entry point, and the barrel drags in three.js and the display/board packages. The
scaffold's `UDT_PIN`/`GAME_DATA_PIN` are literals; `test/tools.test.ts` fails when they drift
from `packages/core` / `packages/game-data`, so bump them with those releases.

## Gotcha: two different `PROTOCOL_VERSION` constants

`relay-client.ts`'s `PROTOCOL_VERSION` is the **source protocol version (`'0.1'`)** — do not
confuse it with `ultimatedarktowerrelay-shared`'s `PROTOCOL_VERSION` (the wire version). Same
name, adjacent packages, different meaning.

## Build & test

`build` is a no-op; `typecheck` = `tsc -b` (project reference to `../creator-engine`).
`test` = `vitest run`; `pretest` rebuilds `@udtc/engine` first (see its build-order note).
