import {
  UltimateDarkTower,
  BluetoothPlatform,
  BluetoothConnectionError,
  BluetoothDeviceNotFoundError,
  BluetoothTimeoutError,
  BluetoothUserCancelledError,
  BufferOutput,
  TowerState,
  ConnectionStatus,
  DeviceInformation,
  Lights,
  TowerSide,
  SealIdentifier,
  LogOutput,
  type UltimateDarkTowerConfig,
} from 'ultimatedarktower';
import { Glyphs } from 'ultimatedarktowerdata';

// ---------------------------------------------------------------------------
// TowerState helpers
// ---------------------------------------------------------------------------

function buildDefaultTowerState(): TowerState {
  const makeLight = () => ({ effect: 0, loop: false });
  const makeLayer = () => ({ light: [makeLight(), makeLight(), makeLight(), makeLight()] });
  const makeDrum = () => ({
    jammed: false,
    calibrated: false,
    position: 0,
    playSound: false,
    reverse: false,
  });
  return {
    drum: [makeDrum(), makeDrum(), makeDrum()],
    layer: [makeLayer(), makeLayer(), makeLayer(), makeLayer(), makeLayer(), makeLayer()],
    audio: { sample: 0, loop: false, volume: 0 },
    beam: { count: 0, fault: false },
    led_sequence: 0,
  } as unknown as TowerState;
}

type BufferOutputType = InstanceType<typeof BufferOutput>;

export interface TowerSnapshot {
  connected: boolean;
  calibrated: boolean;
  performingLongCommand: boolean;
  performingCalibration: boolean;
  battery: {
    currentMillivolts: number;
    previousMillivolts: number;
    currentPercentage: number;
    previousPercentage: number;
  };
  skullDropCount: number;
  connectionStatus: ConnectionStatus | null;
  deviceInfo: DeviceInformation | null;
  towerState: TowerState | null;
  brokenSeals: SealIdentifier[];
  glyphs: Record<string, TowerSide | null>;
  drumPositions: Record<string, TowerSide | null>;
}

/**
 * How long to wait for the tower to report calibration complete before giving up.
 * A full three-drum calibration sweep takes a few seconds; this is a generous
 * ceiling whose only job is to turn an infinite hang into a reportable error.
 */
const CALIBRATION_TIMEOUT_MS = 60_000;

interface PendingCalibration {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface TowerControllerConfig {
  /**
   * Config forwarded verbatim to the `UltimateDarkTower` constructor. Supply `{ adapter }` here to
   * inject a test/emulator BLE adapter (e.g. `MockBluetoothAdapter`) instead of letting the
   * controller pick a platform from `TOWER_PLATFORM`. When omitted, the env-based default is used —
   * so the published server behaves exactly as before, but is now embeddable/testable without
   * mocking the whole `ultimatedarktower` module.
   */
  towerConfig?: UltimateDarkTowerConfig;
}

export class TowerController {
  private static instance: TowerController | null = null;
  private tower: UltimateDarkTower | null = null;
  private lastTowerState: TowerState | null = null;
  private lastDeviceInfo: DeviceInformation | null = null;
  private lastConnectionStatus: ConnectionStatus | null = null;
  private skullCount = 0;
  private pendingCalibration: PendingCalibration | null = null;
  private bufferOutput: BufferOutputType;

  private constructor(private readonly config: TowerControllerConfig = {}) {
    this.bufferOutput = new BufferOutput(500);
  }

  /**
   * Returns the process-wide singleton, creating it on first call. `config` is honored only on that
   * first call (the singleton is created once); later calls return the existing instance.
   */
  static getInstance(config?: TowerControllerConfig): TowerController {
    if (!TowerController.instance) {
      TowerController.instance = new TowerController(config);
    }
    return TowerController.instance;
  }

  private ensureTower(): UltimateDarkTower {
    if (!this.tower) {
      // An injected towerConfig wins (e.g. { adapter: MockBluetoothAdapter }); otherwise fall back
      // to the TOWER_PLATFORM env default.
      const platformEnv = process.env.TOWER_PLATFORM;
      const config =
        this.config.towerConfig ??
        (platformEnv === 'node'
          ? { platform: BluetoothPlatform.NODE }
          : platformEnv === 'web'
            ? { platform: BluetoothPlatform.WEB }
            : undefined);

      this.tower = new UltimateDarkTower(config);

      this.tower.onCalibrationComplete = () => {
        this.settlePendingCalibration();
      };

      this.tower.onSkullDrop = (count: number) => {
        this.skullCount = count;
      };

      this.tower.onBatteryLevelNotify = (_millivolts: number) => {
        // Battery values are tracked by the UDT instance properties
      };

      this.tower.onTowerStateUpdate = (
        newState: TowerState,
        _oldState: TowerState,
        _source: string,
      ) => {
        this.lastTowerState = newState;
      };
    }
    return this.tower;
  }

  setLoggerOutputs(outputs: LogOutput[]): void {
    this.ensureTower();
    this.tower!.setLoggerOutputs([...outputs, this.bufferOutput]);
  }

  /**
   * The rolling in-memory log buffer (last ~500 entries) that `setLoggerOutputs` always keeps
   * attached. Exposed so a diagnostics readout can surface recent driver activity — previously the
   * buffer was filled on every log line but never readable.
   */
  getBuffer(): ReturnType<BufferOutputType['getBuffer']> {
    return this.bufferOutput.getBuffer();
  }

  getBufferSize(): number {
    return this.bufferOutput.getBufferSize();
  }

  get isConnected(): boolean {
    return this.tower?.isConnected ?? false;
  }

  get isCalibrated(): boolean {
    return this.tower?.isCalibrated ?? false;
  }

  get performingLongCommand(): boolean {
    return this.tower?.performingLongCommand ?? false;
  }

  get performingCalibration(): boolean {
    return this.tower?.performingCalibration ?? false;
  }

  // --- Connection methods ---

  async connect(): Promise<void> {
    const t = this.ensureTower();
    await t.connect();
    this.lastDeviceInfo = t.getDeviceInformation();
    this.lastConnectionStatus = t.getConnectionStatus();
  }

  async disconnect(): Promise<void> {
    if (this.tower) {
      await this.tower.disconnect();
    }
  }

  async cleanup(): Promise<void> {
    if (this.tower) {
      await this.tower.cleanup();
    }
  }

  async isConnectedAndResponsive(): Promise<boolean> {
    if (!this.tower) return false;
    return this.tower.isConnectedAndResponsive();
  }

  getConnectionStatus(): ConnectionStatus | null {
    if (!this.tower) return null;
    this.lastConnectionStatus = this.tower.getConnectionStatus();
    return this.lastConnectionStatus;
  }

  getDeviceInformation(): DeviceInformation | null {
    if (!this.tower) return null;
    this.lastDeviceInfo = this.tower.getDeviceInformation();
    return this.lastDeviceInfo;
  }

  setConnectionMonitoring(enabled: boolean): void {
    this.ensureTower();
    this.tower!.setConnectionMonitoring(enabled);
  }

  configureConnectionMonitoring(frequency?: number, timeout?: number): void {
    this.ensureTower();
    this.tower!.configureConnectionMonitoring(frequency, timeout);
  }

  configureBatteryHeartbeatMonitoring(
    enabled?: boolean,
    timeout?: number,
    verifyConnection?: boolean,
  ): void {
    this.ensureTower();
    this.tower!.configureBatteryHeartbeatMonitoring(enabled, timeout, verifyConnection);
  }

  // --- Calibration ---

  /**
   * Calibrates the tower and waits for the tower to report completion.
   *
   * The wait is bounded: completion arrives via a callback, and a jammed drum or a
   * BLE drop mid-calibration means it may never arrive at all. Without a timeout the
   * returned promise never settles and the MCP client hangs with no error to report.
   *
   * @throws {Error} If calibration does not complete within CALIBRATION_TIMEOUT_MS,
   * or if a later calibrate() call supersedes this one.
   */
  async calibrate(): Promise<void> {
    this.requireConnected();

    // Only one calibration can be in flight — hand the previous caller an error
    // rather than orphaning its promise when this call replaces it.
    this.settlePendingCalibration(
      new Error('Calibration superseded by a newer tower_calibrate call'),
    );

    let pending!: PendingCalibration;
    const calibrationDone = new Promise<void>((resolve, reject) => {
      pending = {
        resolve,
        reject,
        timer: setTimeout(() => {
          this.settlePendingCalibration(
            new Error(
              `Calibration did not complete within ${CALIBRATION_TIMEOUT_MS / 1000}s. ` +
                'The tower may be jammed or disconnected — check it and retry.',
            ),
          );
        }, CALIBRATION_TIMEOUT_MS),
      };
      this.pendingCalibration = pending;
    });

    try {
      await this.tower!.calibrate();
      await calibrationDone;
    } finally {
      clearTimeout(pending.timer);
      // Only clear the slot if it is still ours; a superseding call owns it now.
      if (this.pendingCalibration === pending) this.pendingCalibration = null;
    }
  }

  /**
   * Settles the in-flight calibration, if any. Rejects it when given an error,
   * resolves it otherwise. Safe to call when nothing is pending.
   */
  private settlePendingCalibration(error?: Error): void {
    const pending = this.pendingCalibration;
    if (!pending) return;
    this.pendingCalibration = null;
    clearTimeout(pending.timer);
    if (error) pending.reject(error);
    else pending.resolve();
  }

  // --- Audio ---

  async playSoundStateful(soundIndex: number, loop?: boolean, volume?: number): Promise<void> {
    this.requireConnected();
    await this.tower!.playSoundStateful(soundIndex, loop, volume);
  }

  // --- Lights ---

  async lights(lights: Lights): Promise<void> {
    this.requireConnected();
    await this.tower!.lights(lights);
  }

  async setLED(
    layerIndex: number,
    lightIndex: number,
    effect: number,
    loop?: boolean,
  ): Promise<void> {
    this.requireConnected();
    await this.tower!.setLED(layerIndex, lightIndex, effect, loop);
  }

  async allLightsOn(effect?: number): Promise<void> {
    this.requireConnected();
    await this.tower!.allLightsOn(effect);
  }

  async allLightsOff(): Promise<void> {
    this.requireConnected();
    await this.tower!.allLightsOff();
  }

  async lightOverrides(sequence: number, soundIndex?: number): Promise<void> {
    this.requireConnected();
    await this.tower!.lightOverrides(sequence, soundIndex);
  }

  // --- Drums ---

  async rotateWithState(
    top: TowerSide,
    middle: TowerSide,
    bottom: TowerSide,
    soundIndex?: number,
  ): Promise<void> {
    this.requireConnected();
    this.requireCalibrated();
    await this.tower!.rotateWithState(top, middle, bottom, soundIndex);
  }

  async rotateDrumStateful(
    drumIndex: number,
    position: number,
    playSound?: boolean,
  ): Promise<void> {
    this.requireConnected();
    this.requireCalibrated();
    await this.tower!.rotateDrumStateful(drumIndex, position, playSound);
  }

  async randomRotateLevels(level?: number): Promise<void> {
    this.requireConnected();
    this.requireCalibrated();
    await this.tower!.randomRotateLevels(level);
  }

  getCurrentDrumPosition(level: 'top' | 'middle' | 'bottom'): TowerSide {
    this.requireConnected();
    return this.tower!.getCurrentDrumPosition(level);
  }

  // --- Seals ---

  async breakSeal(seal: SealIdentifier, volume?: number): Promise<void> {
    this.requireConnected();
    this.requireCalibrated();
    await this.tower!.breakSeal(seal, volume);
  }

  isSealBroken(seal: SealIdentifier): boolean {
    if (!this.tower) return false;
    return this.tower.isSealBroken(seal);
  }

  getBrokenSeals(): SealIdentifier[] {
    if (!this.tower) return [];
    return this.tower.getBrokenSeals();
  }

  resetBrokenSeals(): void {
    if (this.tower) {
      this.tower.resetBrokenSeals();
    }
  }

  getRandomUnbrokenSeal(): SealIdentifier | null {
    if (!this.tower) return null;
    return this.tower.getRandomUnbrokenSeal();
  }

  // --- State & Glyphs ---

  getCurrentTowerState(): TowerState | null {
    if (!this.tower) return null;
    this.lastTowerState = this.tower.getCurrentTowerState();
    return this.lastTowerState;
  }

  async sendTowerState(state: TowerState): Promise<void> {
    this.requireConnected();
    // Guard against null/undefined or partially-shaped state objects.
    // rtdt_pack_state crashes if state.drum is missing — merge with current
    // state (or a safe default) so all required fields are always present.
    const base = this.getCurrentTowerState() ?? buildDefaultTowerState();
    const complete = {
      drum: state?.drum ?? base.drum,
      layer: state?.layer ?? base.layer,
      audio: state?.audio ?? base.audio,
      beam: state?.beam ?? base.beam,
      led_sequence: state?.led_sequence ?? base.led_sequence,
    } as unknown as TowerState;
    await this.tower!.sendTowerState(complete);
  }

  getGlyphPosition(glyph: Glyphs): TowerSide | null {
    if (!this.tower) return null;
    return this.tower.getGlyphPosition(glyph);
  }

  getAllGlyphPositions(): Record<string, TowerSide | null> {
    if (!this.tower) {
      return { cleanse: null, quest: null, battle: null, banner: null, reinforce: null };
    }
    return this.tower.getAllGlyphPositions();
  }

  getGlyphsFacingDirection(direction: TowerSide): Glyphs[] {
    if (!this.tower) return [];
    return this.tower.getGlyphsFacingDirection(direction);
  }

  get towerSkullDropCount(): number {
    return this.tower?.towerSkullDropCount ?? this.skullCount;
  }

  async resetTowerSkullCount(): Promise<void> {
    this.requireConnected();
    await this.tower!.resetTowerSkullCount();
    this.skullCount = 0;
  }

  // --- Snapshot for resources ---

  getSnapshot(): TowerSnapshot {
    return {
      connected: this.isConnected,
      calibrated: this.isCalibrated,
      performingLongCommand: this.performingLongCommand,
      performingCalibration: this.performingCalibration,
      battery: {
        currentMillivolts: this.tower?.currentBattery ?? 0,
        previousMillivolts: this.tower?.previousBattery ?? 0,
        currentPercentage: this.tower?.currentBatteryPercent ?? 0,
        previousPercentage: this.tower?.previousBatteryPercent ?? 0,
      },
      skullDropCount: this.towerSkullDropCount,
      connectionStatus: this.getConnectionStatus(),
      deviceInfo: this.lastDeviceInfo,
      towerState: this.lastTowerState,
      brokenSeals: this.getBrokenSeals(),
      glyphs: this.getAllGlyphPositions(),
      drumPositions: this.getDrumPositionsMap(),
    };
  }

  private getDrumPositionsMap(): Record<string, TowerSide | null> {
    if (!this.tower || !this.isConnected) {
      return { top: null, middle: null, bottom: null };
    }
    try {
      return {
        top: this.tower.getCurrentDrumPosition('top'),
        middle: this.tower.getCurrentDrumPosition('middle'),
        bottom: this.tower.getCurrentDrumPosition('bottom'),
      };
    } catch {
      return { top: null, middle: null, bottom: null };
    }
  }

  // --- Precondition checks ---

  private requireConnected(): void {
    if (!this.tower || !this.isConnected) {
      throw new BluetoothConnectionError('Tower is not connected. Call tower_connect first.');
    }
  }

  private requireCalibrated(): void {
    this.requireConnected();
    if (!this.isCalibrated) {
      throw new BluetoothConnectionError('Tower is not calibrated. Call tower_calibrate first.');
    }
  }
}

/**
 * Cap on tool calls running at once. The core command queue spaces tower commands 250 ms apart
 * but has no length limit, so a runaway client could otherwise pile up unbounded work.
 */
export const MAX_IN_FLIGHT_TOOL_CALLS = 32;
let inFlight = 0;

/**
 * Wraps a tool handler to catch UDT errors and return MCP-friendly error responses.
 */
export function wrapToolHandler<T>(
  fn: () => Promise<T>,
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  if (inFlight >= MAX_IN_FLIGHT_TOOL_CALLS) {
    return Promise.resolve({
      content: [
        {
          type: 'text' as const,
          text: `Tower is busy: ${inFlight} tool calls already running. Wait for them to finish, then retry.`,
        },
      ],
      isError: true,
    });
  }
  inFlight++;
  return fn()
    .then((result) => ({
      content: [
        {
          type: 'text' as const,
          text: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
        },
      ],
    }))
    .catch((err) => {
      let message = 'Unknown error';
      if (err instanceof BluetoothDeviceNotFoundError) {
        message = `Tower not found: ${err.message}`;
      } else if (err instanceof BluetoothTimeoutError) {
        message = `Bluetooth timeout: ${err.message}`;
      } else if (err instanceof BluetoothUserCancelledError) {
        message = `Operation cancelled: ${err.message}`;
      } else if (err instanceof BluetoothConnectionError) {
        message = `Connection error: ${err.message}`;
      } else if (err instanceof Error) {
        message = err.message;
      }
      return {
        content: [{ type: 'text' as const, text: message }],
        isError: true,
      };
    })
    .finally(() => {
      inFlight--;
    });
}
