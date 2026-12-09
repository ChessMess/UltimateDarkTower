# ultimatedarktowerrelay-client

## 1.0.4

### Patch Changes

- 1d3307d: Publish via npm Trusted Publishing (OIDC). This release carries signed npm provenance, linking the package to the exact GitHub Actions build that produced it. No code changes.
- Updated dependencies [1d3307d]
  - ultimatedarktower@7.1.3
  - ultimatedarktowerrelay-shared@1.0.3

## 1.0.3

### Patch Changes

- bdaa339: Ship an ESM build alongside the CommonJS one so browser bundlers can consume
  these packages directly.

  Both packages were CJS-only (`tsc --build` against `tsconfig.node-lib.json`),
  and `relay-shared`'s barrel uses `export *`, so its emitted `dist/index.js`
  carries a `__exportStar` helper. A Vite/Rollup app importing `RelayClient` got
  CommonJS interop shims for what should be plain named exports — the same
  failure mode `ultimatedarktowerdata` hit before it grew an `import` condition.

  Each package now emits `dist/esm/index.mjs` via esbuild (`--packages=external`,
  so workspace deps resolve through their own export maps) and declares it under
  an `"import"` export condition, with `"require"` still pointing at the existing
  CJS entry. `relay-client`'s export map previously used `"default"`; it is now
  the explicit `"import"`/`"require"` pair.

  Node consumers (`relay-core`, `relay-cli`) are unaffected — they resolve through
  `"require"` exactly as before. This is not a dual-package hazard: the CJS copy
  only ever loads in a Node relay host, the ESM copy only in a browser client, and
  they never share a process.

- Updated dependencies [bdaa339]
  - ultimatedarktowerrelay-shared@1.0.2
  - ultimatedarktower@7.1.2

## 1.0.2

### Patch Changes

- 0babfd7: Stop `pnpm` printing a scary `[ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL]` /
  `Command failed with signal "SIGINT"`/`"SIGTERM"` / `[ELIFECYCLE]` block when a
  dev/watch/preview script (`vite`, `tsc --watch`, `tsx watch`,
  `electron-forge start`, …) is stopped normally with Ctrl-C — no behavior
  change to the scripts themselves, just a clean exit code on interactive
  interrupt. (pnpm delivers SIGINT directly for a top-level `--filter` run, but
  SIGTERM when the interrupt is relayed through a nested `pnpm run` alias —
  both are now handled.)
- Updated dependencies [0babfd7]
  - ultimatedarktower@7.1.1

## 1.0.1

### Patch Changes

- e4e952c: Internal-only: factor the CJS/Node16 `tsconfig.json` family (this package plus `game-data`, the relay family, and `mcp-server`) into a shared root `tsconfig.node-lib.json`, mirroring the existing `tsconfig.browser-lib.json` pattern for `board`/`display`. Each package keeps only its own path options (`outDir`/`rootDir`/`composite`/`include`/`exclude`); the repeated compiler-options block and its explanatory comment move to the shared file.

  No public API or emitted-JS change for `ultimatedarktower`, `ultimatedarktowerdata`, `ultimatedarktowerrelay-shared`, `ultimatedarktowerrelay-core`, or `ultimatedarktowerrelay-client` — verified byte-for-byte identical `dist/` output before/after.

  `mcp-server-return-to-dark-tower` additionally gains the `noUnusedLocals`/`noUnusedParameters`/`noFallthroughCasesInSwitch` strictness its five siblings already had (it was missed by an earlier alignment pass), which surfaced two genuinely dead write-only fields (`TowerController`'s `connected`/`calibrated`) — removed; the public `connected`/`calibrated` snapshot fields are unaffected, since they already read from the `isConnected`/`isCalibrated` getters, not these fields.

- Updated dependencies [e96bc61]
- Updated dependencies [e4e952c]
  - ultimatedarktower@7.1.0
  - ultimatedarktowerrelay-shared@1.0.1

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

## 0.2.1

### Patch Changes

- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktower@6.0.0
