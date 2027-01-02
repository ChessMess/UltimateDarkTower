# ultimatedarktowerrelay-cli

## 0.3.0

### Minor Changes

- ccb0ed6: `TOWER_SOURCE=android` (experimental): the official app can run in Google's Android emulator on the same computer, and the relay joins the emulator's virtual Bluetooth as the tower. It needs no Bluetooth, phone or real tower, and avoids the limits of Windows and macOS. It needs `uv`; the steps are in docs/relay/SETUP.md.

### Patch Changes

- Updated dependencies [ccb0ed6]
  - ultimatedarktowerrelay-core@1.2.0

## 0.2.3

### Patch Changes

- adca6eb: On Windows the relay now says why it can't stand in for the tower, instead of stopping with "Bluetooth error 5". Windows doesn't let it use the tower's Bluetooth name or answer the official app's firmware check. The guides no longer recommend Windows: run the relay on Linux, such as a Raspberry Pi.
- Updated dependencies [adca6eb]
  - ultimatedarktowerrelay-core@1.1.5

## 0.2.2

### Patch Changes

- 0412493: Add the missing `homepage` field so npm links to the package's README instead of the repo root.

## 0.2.1

### Patch Changes

- 1d3307d: Publish via npm Trusted Publishing (OIDC). This release carries signed npm provenance, linking the package to the exact GitHub Actions build that produced it. No code changes.
- Updated dependencies [1d3307d]
  - ultimatedarktower@7.1.3
  - ultimatedarktowerrelay-client@1.0.4
  - ultimatedarktowerrelay-core@1.1.4
  - ultimatedarktowerrelay-shared@1.0.3

## 0.2.0

### Minor Changes

- ef405dc: Add `s` and `d` keyboard shortcuts to the relay CLI's live dashboard: `s` starts/stops BLE
  advertising on the active tower source, `d` disconnects the currently-connected companion app
  (and immediately resumes advertising for a reconnect). Both are no-ops-safe manual controls for
  states that previously only changed automatically at startup/shutdown.
- 980cdc1: Add a live status board (built on [Ink](https://github.com/vadimdemedes/ink)) to the relay CLI,
  replacing the six print-and-go-silent startup lines with a live view of the relay URL (including
  your LAN address, so a phone can connect), tower/BLE state, decoded drum/LED/audio state,
  connected clients, and an activity feed. Keys: `q` quit, `r` resend the last command, `l` toggle
  JSONL logging.

  - **This package is now ESM** (`"type": "module"`) — Ink is ESM-only. Nothing in this monorepo
    imports `ultimatedarktowerrelay-cli`, so this is not a breaking change for any workspace
    consumer, but it is worth knowing if you depend on it externally as a library rather than via
    its `bin` entries.
  - The board only mounts when both stdout and stdin are a real terminal; set `RELAY_DASHBOARD=0`
    to force the previous plain-line output. Piped, Docker, and systemd usage is unaffected — it
    already falls outside that check and gets the same output as before.

- 2e7421e: Publish the relay CLI to npm so players can run it with `npx ultimatedarktowerrelay-cli` — no
  clone, no `pnpm install`, no build step. The BLE native modules already ship N-API prebuilds for
  Windows/macOS/Linux, so there is nothing to compile.

  - `private: false` with two `bin` entries (one matching the package name, so `npx` resolves it
    unambiguously) and a `files` allow-list, plus a `LICENSE`.
  - New `RELAY_LOG_DIR` env var. The log directory is cwd-relative, which under `npx` means the
    folder the user ran the command from rather than the package directory.
  - Startup now prints the hosted UTDD URL and the relay address to paste into its "Official app"
    panel, so the next step doesn't require finding a doc.
  - `sourceMap`/`declarationMap` off: `files` ships `dist` but not `src`, so the maps would have
    pointed at sources absent from the tarball.

### Patch Changes

- Updated dependencies [bdaa339]
  - ultimatedarktowerrelay-shared@1.0.2
  - ultimatedarktowerrelay-client@1.0.3
  - ultimatedarktower@7.1.2
  - ultimatedarktowerrelay-core@1.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [cdf7f37]
- Updated dependencies [cdf7f37]
  - ultimatedarktower@7.0.0
  - ultimatedarktowerrelay-shared@1.0.0
  - ultimatedarktowerrelay-client@1.0.0
  - ultimatedarktowerrelay-core@1.0.0

## 0.1.1

### Patch Changes

- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktower@6.0.0
  - ultimatedarktowerrelay-core@0.3.0
  - ultimatedarktowerrelay-client@0.2.1
