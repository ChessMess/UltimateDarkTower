# Setup — running the relay per platform

_Docs: [Index](README.md) > Operator > Setup_

The relay advertises a **BLE tower emulator** the official _Return to Dark Tower_ companion
app connects to, then relays tower traffic to digital consumers over WebSocket.

> **Key platform fact:** only **Linux** hosts can expose the Device Information
> Service the app needs to clear its "checking firmware" screen. See
> [MACOS_BLE_PERIPHERAL_LIMITATION.md](MACOS_BLE_PERIPHERAL_LIMITATION.md). For a
> **standalone** tower emulator (no real-tower handoff), use Linux / Raspberry Pi.
> [Windows can't emulate the tower](#windows).

Common steps:

```bash
npm install
npm run build
npm start            # BLE tower emulator (companion app connects)
# or, no hardware:
npm run start:mock   # BLE-free canned-command source
```

Environment:

| Var                                                                  | Default         | Purpose                                                                                                                                                                                              |
| -------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RELAY_PORT`                                                         | `8765`          | WebSocket relay port                                                                                                                                                                                 |
| `TOWER_SOURCE`                                                       | `emulator`      | `emulator` (real BLE; legacy alias `fake`) · `mock` (BLE-free) · `real` (drive from a physical master tower) · `bridge` (app→TowerEmulator→real tower) · `android` (the app in the Android emulator) |
| `LOGGING`                                                            | on              | set `0` to disable JSONL logging                                                                                                                                                                     |
| `TOWER_DIS_FIRMWARE_REVISION`                                        | captured value  | DIS firmware revision the app gates on                                                                                                                                                               |
| `TOWER_DIS_{MANUFACTURER,MODEL,HARDWARE_REVISION,SOFTWARE_REVISION}` | captured values | other DIS fields                                                                                                                                                                                     |
| `RELAY_DASHBOARD`                                                    | on              | set `0` to disable the live status board and fall back to plain log lines                                                                                                                            |

The relay CLI opens on a live status board (relay URL, tower/BLE state, connected clients,
activity feed) when both stdout and stdin are a real terminal. Under a supervisor (systemd,
Docker `-d`, a piped log) it isn't a terminal, so the board disables itself automatically and
you get the same plain lines as before — no need to set `RELAY_DASHBOARD=0` yourself in that
case, though it's there if you want plain output on an interactive terminal too.

---

## macOS (primary dev platform)

```bash
npm start
```

macOS **cannot expose the DIS** (CoreBluetooth blocks `0x180A` in peripheral mode), so
the app stalls on "checking firmware". Workaround: connect the app to a **real tower**
to clear that screen, then reconnect to the tower emulator. For a standalone experience use
Linux/Pi. See [MACOS_BLE_PERIPHERAL_LIMITATION.md](MACOS_BLE_PERIPHERAL_LIMITATION.md).

The phone running the official app must stay within BLE range (~10 m) of the host; pair
it via **iPhone Mirroring** (macOS Sequoia 15+) or Android **Phone Link**.

---

## Linux / Raspberry Pi (standalone tower emulator)

A Raspberry Pi Zero W (or any BlueZ Linux host) can expose the DIS, so the app clears
the firmware screen **without** a real-tower handoff — ideal for an always-on tower emulator.

### 1. Install BlueZ and Node.js

```bash
# Debian/Ubuntu/Raspberry Pi OS
sudo apt-get update
sudo apt-get install -y bluetooth bluez libbluetooth-dev libudev-dev
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 2. Grant Node raw-socket access for BLE peripheral mode

```bash
sudo setcap cap_net_raw,cap_net_admin+eip $(which node)
```

(Or run with `sudo` during development — not recommended for production.)

### 3. Run the relay

```bash
npm install && npm run build
# Override the firmware revision if the app reports the tower as out of date:
TOWER_DIS_FIRMWARE_REVISION=<value-the-app-accepts> npm start
```

On startup the log shows `exposing Device Information Service (firmware: …)`. Connect the
official app (Android via Phone Link, or an iOS device) and confirm it clears "checking
firmware". The exact firmware value the current app accepts is unconfirmed — validate
against the live app and set `TOWER_DIS_FIRMWARE_REVISION` accordingly.

---

## Windows

Windows **can't emulate the tower**, so `emulator` and `bridge` modes stop at startup with
an explanation. Two things are in the way, and the relay can't change either:

- **The name.** The official app looks for a device named exactly `ReturnToDarkTower`.
  Windows always advertises the PC's own Bluetooth name.
- **The DIS.** Windows reserves `0x180A`; publishing it fails with "Creating GATT service
  failed with Bluetooth error 5". Without it the app can't check the firmware.

The macOS real-tower handoff doesn't help either. It gets past the firmware check, but the app
then looks for the tower's name again to reconnect, and Windows is still advertising the PC's.
Renaming the PC to `ReturnToDarkTower` is untested.

Plugging in a USB Bluetooth adapter doesn't help, because the relay still goes through
Windows' Bluetooth. Run the relay on Linux or a Raspberry Pi instead. The digital table can
stay on the PC: forward the port with `ssh -L 8765:localhost:8765 <user>@<relay-host>`.

`TOWER_SOURCE=mock` and `TOWER_SOURCE=real` don't emulate the tower, so this doesn't affect them.

Or run the official app on the PC too, in the Android emulator: see the next section.

---

## Android emulator (`TOWER_SOURCE=android`, experimental)

The official app runs in Google's Android emulator, and the relay joins the emulator's virtual
Bluetooth as the tower. It needs no Bluetooth, phone, tablet or real tower, so it works around
both the Windows and the macOS limits.

Tried so far: the relay with the app 1.3.9 on macOS (Android 13, Apple silicon). The same approach,
without the relay, has worked on Windows 11 (Android 16, x86_64, with the app from the Play Store).
Full games are untested.

1. Install [uv](https://docs.astral.sh/uv/getting-started/installation/), which fetches Python and
   [Bumble](https://google.github.io/bumble/) for the relay, and
   [Android Studio](https://developer.android.com/studio), which includes the emulator.
2. In Android Studio's Device Manager, create a device with a **Google Play** image. On a Windows PC
   choose Android 16: on Android 14 the app crashes while loading.
3. Start it from a terminal. The `emulator` program is in the Android SDK's `emulator` folder.

   ```bash
   emulator -avd <device name> -packet-streamer-endpoint default -no-snapshot-load
   ```

4. In the emulator, sign in to Google Play and install Return to Dark Tower. Allow it to find nearby
   devices when it asks.
5. Start the relay, then connect in the app and open the digital table as usual.

   ```bash
   TOWER_SOURCE=android npx ultimatedarktowerrelay-cli          # macOS, Linux
   ```

   ```powershell
   $env:TOWER_SOURCE = 'android'; npx ultimatedarktowerrelay-cli  # Windows PowerShell
   ```

**The app keeps scanning, or says "The Tower couldn't connect":** the emulator's Bluetooth stops
working when it resumes from a snapshot, which `-no-snapshot-load` prevents. Or turn Bluetooth off
and on in the emulator's settings, then close and reopen the app.

---

## Real master tower (`TOWER_SOURCE=real`)

Instead of advertising a tower emulator, the relay can connect to a **physical** tower as a
BLE central and relay its state to consumers (PRD FR-5.1 — the "master tower → remote
mirrors" model). This needs the optional native dependency **`@stoprocent/noble`**
(installed automatically where its prebuild is available; if its build fails the relay
still runs in emulator/mock mode, and `TOWER_SOURCE=real` prints a clear error).

```bash
TOWER_SOURCE=real npm start
```

The relay scans for `ReturnToDarkTower`, connects, subscribes to its notifications, and
broadcasts each 20-byte state packet to consumers. This mode is **read-only** — it
mirrors the tower's state outward; it does not drive/write to the tower, and it must be
the sole BLE connection to that tower (the official app can't be connected to the same
tower at the same time). Works on Linux/Raspberry Pi or macOS as a central.

`TOWER_SOURCE=real` is **resilient** (FR-5.3): it drives the tower through UDT's high-level
`UltimateDarkTower` class, which monitors the connection (GATT health check + battery-heartbeat
timeout with verification) and reports drops; the relay then retries the initial connect in the
background (so you can start it before powering the tower on) and reconnects with backoff when the
tower drops (showing "Game Paused", then resuming).

---

## Bridge mode — app drives a real tower (`TOWER_SOURCE=bridge`)

Runs a **TowerEmulator** (the official app connects to it, as in `emulator` mode) **and** a
**RealTower** together: every command the app writes is forwarded **verbatim** onto a
physical master tower the relay drives as a BLE central, while the same commands are
broadcast to mirror / digital consumers. This lets the app drive a real tower _through_
the relay (simultaneous emulator + real).

```bash
TOWER_SOURCE=bridge npm start
```

Requirements & caveats:

- Needs **both** `@stoprocent/bleno` (peripheral, for the app) **and** `@stoprocent/noble`
  (central, for the real tower).
- The app needs the DIS, so — like standalone `emulator` mode — bridge mode realistically runs
  on **Linux/Raspberry Pi**, not macOS or Windows.
- ⚠️ **Concurrent BLE roles:** the host's adapter must act as peripheral _and_ central at the
  same time. Not all adapters/stacks support this, and the two native addons may contend for
  the HCI device — you may need a **second BLE dongle**. This is a hardware constraint to
  validate on your setup.
- The real tower is a **write-only target** here: its own notifications aren't broadcast (the
  app/TowerEmulator is the source of truth), and the RealTower reconnects in the background if it
  drops.

---

## Consumers

Any consumer connects with the SDK (`ultimatedarktowerrelay-client`) to
`ws://<host>:<RELAY_PORT>`. For a quick headless check on the same machine:

```bash
npm run mock:consumer                 # observer
MOCK_ROLE=participant npm run mock:consumer   # participant — fires a demo dropSkull
```

To build your own consumer, see [GETTING_STARTED.md](GETTING_STARTED.md) and [API.md](API.md).

---

**See also:** [MACOS_BLE_PERIPHERAL_LIMITATION.md](MACOS_BLE_PERIPHERAL_LIMITATION.md) ·
[TROUBLESHOOTING.md](TROUBLESHOOTING.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[GETTING_STARTED.md](GETTING_STARTED.md)
