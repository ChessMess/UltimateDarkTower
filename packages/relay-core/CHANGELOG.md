# ultimatedarktowerrelay-core

## 1.2.0

### Minor Changes

- ccb0ed6: `TOWER_SOURCE=android` (experimental): the official app can run in Google's Android emulator on the same computer, and the relay joins the emulator's virtual Bluetooth as the tower. It needs no Bluetooth, phone or real tower, and avoids the limits of Windows and macOS. It needs `uv`; the steps are in docs/relay/SETUP.md.

## 1.1.5

### Patch Changes

- adca6eb: On Windows the relay now says why it can't stand in for the tower, instead of stopping with "Bluetooth error 5". Windows doesn't let it use the tower's Bluetooth name or answer the official app's firmware check. The guides no longer recommend Windows: run the relay on Linux, such as a Raspberry Pi.

## 1.1.4

### Patch Changes

- 1d3307d: Publish via npm Trusted Publishing (OIDC). This release carries signed npm provenance, linking the package to the exact GitHub Actions build that produced it. No code changes.
- Updated dependencies [1d3307d]
  - ultimatedarktower@7.1.3
  - ultimatedarktowerdata@3.1.1
  - ultimatedarktowerrelay-shared@1.0.3

## 1.1.3

### Patch Changes

- Updated dependencies [5f9deec]
- Updated dependencies [974549e]
- Updated dependencies [9046309]
- Updated dependencies [bdaa339]
  - ultimatedarktowerdata@3.0.0
  - ultimatedarktowerrelay-shared@1.0.2
  - ultimatedarktower@7.1.2

## 1.1.2

### Patch Changes

- 0babfd7: Stop `pnpm` printing a scary `[ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL]` /
  `Command failed with signal "SIGINT"`/`"SIGTERM"` / `[ELIFECYCLE]` block when a
  dev/watch/preview script (`vite`, `tsc --watch`, `tsx watch`,
  `electron-forge start`, …) is stopped normally with Ctrl-C — no behavior
  change to the scripts themselves, just a clean exit code on interactive
  interrupt. (pnpm delivers SIGINT directly for a top-level `--filter` run, but
  SIGTERM when the interrupt is relayed through a nested `pnpm run` alias —
  both are now handled.)
- Updated dependencies [25c9a5e]
- Updated dependencies [0babfd7]
  - ultimatedarktowerdata@2.2.0
  - ultimatedarktower@7.1.1

## 1.1.1

### Patch Changes

- e4e952c: Internal-only: factor the CJS/Node16 `tsconfig.json` family (this package plus `game-data`, the relay family, and `mcp-server`) into a shared root `tsconfig.node-lib.json`, mirroring the existing `tsconfig.browser-lib.json` pattern for `board`/`display`. Each package keeps only its own path options (`outDir`/`rootDir`/`composite`/`include`/`exclude`); the repeated compiler-options block and its explanatory comment move to the shared file.

  No public API or emitted-JS change for `ultimatedarktower`, `ultimatedarktowerdata`, `ultimatedarktowerrelay-shared`, `ultimatedarktowerrelay-core`, or `ultimatedarktowerrelay-client` — verified byte-for-byte identical `dist/` output before/after.

  `mcp-server-return-to-dark-tower` additionally gains the `noUnusedLocals`/`noUnusedParameters`/`noFallthroughCasesInSwitch` strictness its five siblings already had (it was missed by an earlier alignment pass), which surfaced two genuinely dead write-only fields (`TowerController`'s `connected`/`calibrated`) — removed; the public `connected`/`calibrated` snapshot fields are unaffected, since they already read from the `isConnected`/`isCalibrated` getters, not these fields.

- Updated dependencies [e96bc61]
- Updated dependencies [e4e952c]
  - ultimatedarktower@7.1.0
  - ultimatedarktowerdata@2.0.1
  - ultimatedarktowerrelay-shared@1.0.1

## 1.1.0

### Minor Changes

- 2964044: Add a package `exports` map with first-class, bleno-free subpaths.

  `./logAnalysis` and `./eventLog` are now real subpath exports, so log-reading tools (the relay CLI's `analyze`/`replay`) can import the pure helpers without pulling in the barrel — which re-exports `TowerEmulator` and would initialize `@stoprocent/bleno`. Previously this relied on a reach-through into `dist/` that only worked because the package had no `exports` field.

  Note: defining `exports` means only `.`, `./logAnalysis`, and `./eventLog` are importable — deep `ultimatedarktowerrelay-core/dist/*` paths are no longer part of the public surface. Import the barrel (`ultimatedarktowerrelay-core`) or one of the named subpaths instead.

## 1.0.0

### Major Changes

- cdf7f37: Raise the declared Node floor to `>=22.13.0`.

  These packages previously declared `engines.node: ">=18.0.0"`, which was never verified —
  the monorepo's own toolchain requires Node >= 22.13 (pnpm 11.9 loads `node:sqlite`) and CI
  only ever exercised Node 22 and 24. The claim is now aligned with what is actually built and
  tested.

  `engines` is advisory by default: npm emits an `EBADENGINE` warning rather than failing the
  install unless the consumer has set `engine-strict`. Node 18 reached end of life, and the
  compiled output itself is unchanged by this release.

  Also corrects `packages/board`'s `three` peer range, which was `^0.170.0` — on a `0.x` line
  that resolves to `>=0.170.0 <0.171.0` and could not be satisfied by the `three` version the
  package is actually built and tested against. It now matches `packages/display` at
  `>=0.185.0`.

  Bundled with this Node-floor bump rather than releasing separately (same set of packages,
  same window): `ultimatedarktower`, `ultimatedarktowerdata`, `ultimatedarktowerrelay-shared`,
  `ultimatedarktowerrelay-core`, and `ultimatedarktowerrelay-client` move their TypeScript
  compile target from `ES2017` to `ES2022`, matching the rest of the workspace, plus enable
  `noUnusedLocals`/`noUnusedParameters`/`noFallthroughCasesInSwitch`. **Module format is
  unchanged** — these packages still emit CommonJS (`module`/`moduleResolution` stay
  `Node16`/`Node16`, now with `exports`-map-aware resolution rather than the previous
  `commonjs`+implicit-`node10`). Adopting the workspace's `ESNext`/`bundler` module settings
  outright was evaluated and rejected: verified directly that it makes `require()` throw
  `ERR_MODULE_NOT_FOUND` for every consumer of these `require()`-based CJS packages, since
  none of them declare `"type": "module"`. `ES2022` output syntax on a package that already
  requires Node >= 22.13 (this same release) is not a compatibility concern.

### Patch Changes

- Updated dependencies [cdf7f37]
- Updated dependencies [cdf7f37]
  - ultimatedarktower@7.0.0
  - ultimatedarktowerrelay-shared@1.0.0
  - ultimatedarktowerdata@2.0.0

## 0.3.0

### Minor Changes

- 6a89e0e: Depend on `ultimatedarktowerdata` directly for `TOWER_LIGHT_SEQUENCES` and `TOWER_AUDIO_LIBRARY`,
  used by `logAnalysis`'s reverse-name lookups. These moved out of `ultimatedarktower` in its v6.0.0.

  This makes `logAnalysis`'s "Bluetooth-free" design (documented in its own header) literally true at
  the package level, not just true by tree-shaking — `ultimatedarktowerdata` has zero dependencies
  and no Bluetooth, where `ultimatedarktower` (still a dependency of this package for its other
  modules) is not importable without pulling in the BLE stack's package graph.

### Patch Changes

- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktower@6.0.0
  - ultimatedarktowerdata@1.0.0
