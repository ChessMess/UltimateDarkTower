/**
 * AndroidTower — stands in for the tower inside the Android emulator.
 *
 * The official app, running in Google's Android emulator, connects over the
 * emulator's virtual Bluetooth. No Bluetooth hardware or real tower is involved, so
 * this works where the computer's own Bluetooth can't pass for the tower (Windows, and
 * macOS without the real-tower handoff).
 *
 * The radio is `python/android_tower.py`, run with `uv`. It only carries bytes: every
 * reply is decided here or by the NotificationSynthesizer.
 */

import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { EventEmitter } from 'events';
import path from 'path';
import { createInterface } from 'readline';
import {
  TOWER_DEVICE_NAME,
  UART_RX_CHARACTERISTIC_UUID,
  UART_SERVICE_UUID,
  UART_TX_CHARACTERISTIC_UUID,
} from 'ultimatedarktower';
import type { TowerEmulatorState } from 'ultimatedarktowerrelay-shared';
import { TOWER_COMMAND_LENGTH, TOWER_STATE_NOTIFICATION_TYPE } from './commandParser';
import { resolveDeviceInfo, type DeviceInformation } from './deviceInfo';
import type { NotificationSink } from './notificationSynthesizer';
import type { TowerSource, TowerSourceEventMap } from './towerSource';

const SCRIPT = path.join(__dirname, '..', 'python', 'android_tower.py');
/** What a real tower sends first, when the app subscribes: a battery reading. */
const INITIAL_HEARTBEAT = Buffer.from([0x07, 0x00, 0x00, 0x0c, 0x10]);
/** A real tower answers a light show only once it is over; see TowerEmulator. */
const ANIMATION_ECHO_DELAY_MS = 1600;
const AUDIO = 15;
const SKULL_COUNT = 17;
const LIGHT_SHOW = 19;

/** Construction options for {@link AndroidTower}. */
export interface AndroidTowerOptions {
  /** Overrides for the identity the app reads, as for TowerEmulator. */
  deviceInfo?: Partial<DeviceInformation>;
  /** Bumble transport of the emulator. Default `android-netsim`. */
  transport?: string;
  /** Starts the radio process. Replaced in tests. */
  spawnRadio?: (config: string) => ChildProcessWithoutNullStreams;
}

/** A line from android_tower.py. */
interface RadioEvent {
  event: 'ready' | 'connected' | 'subscribed' | 'unsubscribed' | 'disconnected' | 'command';
  hex?: string;
}

export class AndroidTower
  extends EventEmitter<TowerSourceEventMap>
  implements TowerSource, NotificationSink
{
  private _radio: ChildProcessWithoutNullStreams | null = null;
  private _connected = false;
  private _subscribed = false;
  /** The last 20-byte state the app was told, so replies and skull drops build on it. */
  private _reported: Buffer | null = null;
  private readonly _echoes = new Set<ReturnType<typeof setTimeout>>();
  private readonly _config: string;
  private readonly _spawnRadio: (config: string) => ChildProcessWithoutNullStreams;

  constructor(options: AndroidTowerOptions = {}) {
    super();
    const info = resolveDeviceInfo(options.deviceInfo);
    this._config = JSON.stringify({
      name: TOWER_DEVICE_NAME,
      service: UART_SERVICE_UUID,
      write: UART_TX_CHARACTERISTIC_UUID,
      notify: UART_RX_CHARACTERISTIC_UUID,
      info: {
        '2a29': info.manufacturerName,
        '2a24': info.modelNumber,
        '2a27': info.hardwareRevision,
        '2a26': info.firmwareRevision,
        '2a28': info.softwareRevision,
      },
      transport: options.transport ?? 'android-netsim',
    });
    this._spawnRadio =
      options.spawnRadio ?? ((config) => spawn('uv', ['run', '--script', SCRIPT, config]));
  }

  /**
   * Join the running Android emulator. Resolves once the app can find the tower.
   * There is no timeout: the first run downloads Python packages.
   */
  startAdvertising(): Promise<void> {
    if (this._radio) return Promise.resolve();
    console.log('[AndroidTower] joining the Android emulator (the first run downloads packages)…');
    const radio = this._spawnRadio(this._config);
    this._radio = radio;

    return new Promise((resolve, reject) => {
      let ready = false;
      let lastError = '';

      createInterface({ input: radio.stdout }).on('line', (line) => {
        if (this._radio !== radio) return;
        let message: RadioEvent;
        try {
          message = JSON.parse(line) as RadioEvent;
        } catch {
          console.log('[AndroidTower]', line);
          return;
        }
        if (message.event === 'ready') {
          ready = true;
          this.emit('state-change', 'advertising');
          resolve();
        } else {
          this.onRadioEvent(message);
        }
      });
      createInterface({ input: radio.stderr }).on('line', (line) => {
        if (line.trim()) lastError = line.trim();
        console.log('[AndroidTower]', line);
      });
      // Writing to a radio that has just exited; 'close' reports it.
      radio.stdin.on('error', () => {});

      const ended = (reason: string): void => {
        if (this._radio !== radio) {
          // stopAdvertising() was called.
          if (!ready) reject(new Error('Stopped before the Android emulator was ready.'));
          return;
        }
        this._radio = null;
        this.disconnected();
        this.emit('state-change', 'error');
        console.error(`[AndroidTower] ${reason}`);
        if (!ready) reject(new Error(reason));
      };
      radio.on('error', (err: NodeJS.ErrnoException) =>
        ended(
          err.code === 'ENOENT'
            ? 'The Android emulator mode needs uv. Install it from https://docs.astral.sh/uv/ and try again.'
            : `Couldn't start the Android emulator connection: ${err.message}`,
        ),
      );
      radio.on('close', () =>
        ended(
          ready
            ? `Lost the Android emulator. ${lastError}`.trim()
            : `Couldn't join the Android emulator. Start it first, with "-packet-streamer-endpoint default -no-snapshot-load". (${lastError})`,
        ),
      );
    });
  }

  /** Leave the emulator. Closing stdin ends the radio process. */
  async stopAdvertising(): Promise<void> {
    const radio = this._radio;
    if (!radio) return;
    this._radio = null;
    const closed = new Promise<void>((resolve) => radio.once('close', () => resolve()));
    radio.stdin.end();
    // uv may be stuck downloading, and then nothing is reading stdin yet.
    const kill = setTimeout(() => radio.kill(), 3000);
    await closed;
    clearTimeout(kill);
    this.disconnected();
    this.emit('state-change', 'idle');
  }

  /** Send a notification to the app. Returns false if the app isn't listening. */
  sendTxNotification(data: Buffer): boolean {
    if (!this._radio || !this._subscribed) return false;
    if (data.length === TOWER_COMMAND_LENGTH) this._reported = Buffer.from(data);
    this._radio.stdin.write(`${JSON.stringify({ notify: data.toString('hex') })}\n`);
    return true;
  }

  /** The last state the app was told: the baseline for synthesized notifications. */
  getLastCommand(): number[] | null {
    return this._reported ? Array.from(this._reported) : null;
  }

  private onRadioEvent(message: RadioEvent): void {
    switch (message.event) {
      case 'connected':
        this._connected = true;
        this.emit('state-change', 'connected' satisfies TowerEmulatorState);
        this.emit('companion-connected', 'android-emulator');
        break;
      case 'subscribed':
        this._subscribed = true;
        this.sendTxNotification(INITIAL_HEARTBEAT);
        break;
      case 'unsubscribed':
        this._subscribed = false;
        break;
      case 'disconnected':
        this.disconnected();
        this.emit('state-change', 'advertising');
        break;
      case 'command': {
        const data = Buffer.from(message.hex ?? '', 'hex');
        this.emit('command', data);
        this.echo(data);
        break;
      }
    }
  }

  /**
   * Answer a state command as the real tower does, with the sound and light show over.
   * Calibration is a single byte, and the NotificationSynthesizer answers that.
   */
  private echo(data: Buffer): void {
    if (data.length !== TOWER_COMMAND_LENGTH) return;
    const timer = setTimeout(
      () => {
        this._echoes.delete(timer);
        const reply = Buffer.from(data);
        reply[0] = TOWER_STATE_NOTIFICATION_TYPE;
        reply[AUDIO] = 0;
        reply[LIGHT_SHOW] = 0;
        // A skull may have fallen while this waited.
        if (this._reported) reply[SKULL_COUNT] = this._reported[SKULL_COUNT];
        this.sendTxNotification(reply);
      },
      data[LIGHT_SHOW] ? ANIMATION_ECHO_DELAY_MS : 0,
    );
    this._echoes.add(timer);
  }

  private disconnected(): void {
    for (const timer of this._echoes) clearTimeout(timer);
    this._echoes.clear();
    this._reported = null;
    this._subscribed = false;
    if (!this._connected) return;
    this._connected = false;
    this.emit('companion-disconnected', 'android-emulator');
  }
}
