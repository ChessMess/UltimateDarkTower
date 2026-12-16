# apps/mcp-server (`mcp-server-return-to-dark-tower`) — MCP server

An MCP server that lets AI assistants control the physical tower via `ultimatedarktower`.
**The only app that publishes to npm** (`private: false`) — `npx` is how an MCP server is
consumed.

## Build: esbuild bundle + game-content copy

`build` = clear `dist/`, `node scripts/build.mjs`, then copy `src/game-content` to `dist/game-content`. The
script bundles `src/index.ts` into one `dist/index.js`: declared `dependencies`/`peerDependencies`
stay external, everything else (notably the private `@udtc/*` packages) is bundled. Its metafile
check fails the build on an undeclared external, on bundled browser-only code (import
`@udtc/adapters/tools`, never the `@udtc/adapters` barrel), or on a lost `#!` line.

- **`@udtc/*` go in `devDependencies`, never `dependencies`.** They're bundled, and they don't
  exist on npm, so a `dependencies` entry breaks every `npx` install (only `verify:pack` catches
  that, not CI).
- **`ajv` gets bundled, not declared.** ajv has no `exports` map, so Node ESM can't resolve the
  `ajv/dist/2020` import the validators use.
- **The build also copies the glyph SVGs from `packages/assets/glyphs/` into `dist/glyphs/`**
  (`loadGlyphSvg` falls back to the package under tsx). `@udtc/assets` serves bundler URLs, which
  esbuild can't resolve for a Node bundle, so a build-time copy is the single-source route here.
- The game-content markdown isn't code, so the copy step is load-bearing. `src/load-asset.ts`
  sits directly under `src/` so its directory is `src/` under tsx and `dist/` in the bundle.
- `tsc` only typechecks (`noEmit`, base config with bundler resolution; see `CONFIGURATION.md`).

## MCP protocol: 2026-07-28 via SDK v2 (both eras served)

Built on the v2 TypeScript SDK (`@modelcontextprotocol/server` + `/node`), not the retired
`@modelcontextprotocol/sdk`. `index.ts` has **one server factory** used by `serveStdio` and by
`createMcpHandler` (HTTP, mounted with `node:http` + `toNodeHandler`). The SDK answers 2026-07-28
clients natively and 2025-era clients via its stateless legacy fallback.

- **No sessions.** HTTP builds a fresh `McpServer` per request, so the factory must only
  _register_. Keep all state in module scope (the `TowerController` singleton), never on a server
  instance.
- **Logs → stderr** (`utils/logger.ts` `StderrLogOutput`). MCP logging is deprecated in the spec,
  and stdout is the stdio protocol channel, so never log to stdout.
- **HTTP binds `127.0.0.1` only.** The Host/Origin guards (`localhostHostValidation` +
  `localhostOriginValidation`; Origin checking is a spec MUST) stop browser DNS-rebinding, not
  LAN clients, which can forge `Host: localhost`. The loopback bind is the network boundary, so
  don't widen it. `/mcp` and `/health` are the only routes.
- **v1 `@modelcontextprotocol/sdk` is a devDependency on purpose.** It's the 2025-era client in
  `scripts/verify-pack.mjs`. Never let it back into `dependencies` or non-test `src`.
- v2 clients default to the legacy handshake. To exercise the modern path a client must opt in
  (`versionNegotiation: { mode: { pin: '2026-07-28' } }`), which `verify:pack` does.

**Before releasing, run `pnpm --filter mcp-server-return-to-dark-tower verify:pack`.** It packs
the server, installs the tarball outside the workspace, and drives it with both protocol eras over
stdio and HTTP. It's not in `pnpm run ci` because it needs the network (deps resolve from npm).

## Publishing

Because it's `private: false`, Changesets publishes it automatically (the config `ignore` list
is empty). **`changeset publish` runs `prepack`** — an app that publishes must not keep
`prepack`/`prepublishOnly` scripts that call devDeps the monorepo strips. The failure-mode
playbook (masked TypeError, npm Trusted Publisher entries, 2FA) lives in the **root CLAUDE.md
"Releasing (Changesets)" section** — this package is where that scenario first fired
(`@1.0.1`, Jul 2026); don't duplicate it here.

## Conventions

- Zod-validates all hardware inputs (sides, levels, sound indices, effects).
- **Query tools declare `annotations: { readOnlyHint: true }`**; clients use it to skip
  confirmation prompts, so never put it on a tool that changes the tower's lights, sound, drums or state.
  `tools/annotations.test.ts` pins the exact set.
- `wrapToolHandler` caps concurrent tool calls (`MAX_IN_FLIGHT_TOOL_CALLS`), because the core
  command queue has no length limit.
- Shutdown order: close HTTP, `await` the MCP handler's and stdio's `close()`, then
  `tower.cleanup()` last (an in-flight command still owns the BLE link).
- **`creator_*` tools are defined in `@udtc/adapters/tools` (`definitions.ts`), not here.**
  `tools/creator.ts` only adapts them: adds the host-only `doc` argument, registers through
  `fromJsonSchema()`, and returns `structuredContent` plus the same JSON as text. Change a
  creator tool's schema or behavior in the core, so the Creator's WebMCP tools stay identical.
  The build copies `docs/creator/node-catalog.md` into `dist/` for `udt-creator://node-catalog`.
- **Drafts live in `src/drafts.ts` at module scope** (HTTP builds a server per request; never
  keep them on an `McpServer`). UUIDv4 ids, LRU cap 20, 2 h idle expiry, unknown id = an
  `isError` result naming how to start again. `verify:pack` checks a draft survives from
  `creator_new_scenario` to `creator_export_scenario` over HTTP.
- Each core definition's `doc` field (`none`/`inline`/`draft`/`either`) decides which host
  argument `tools/creator.ts` adds (`doc` and/or `draftId`); `returnsDoc` tools hand back
  `{doc, result}` and the host stores `doc` as the draft.
- List results carry a 1 h public cache hint (`LIST_CACHE` in `index.ts`). `resources/read`
  stays uncached except per-resource `cacheHint` on static creator resources: `tower://`
  resources are live state.
- One singleton `UltimateDarkTower` instance per process (behind `TowerController`), reused
  across commands and across the per-request `McpServer` instances.
- Tests are vitest (colocated under `src/`). Depends on `ultimatedarktower` +
  `ultimatedarktowerdata` (`workspace:^`).
