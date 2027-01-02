/**
 * deviceInfo — the BLE Device Information Service (DIS, 0x180A) identity the
 * tower emulator presents to the official companion app.
 *
 * Why this matters: the official app reads the DIS **firmware revision** to
 * decide whether the tower needs a firmware update. Without a DIS it stalls on
 * the "checking firmware" screen and never proceeds. So a standalone tower emulator
 * must expose a DIS whose firmware revision the app accepts as "up to date"
 * (otherwise the app may try to flash the tower emulator).
 *
 * Platform note: macOS CoreBluetooth blocks standard Bluetooth SIG UUIDs (incl.
 * 0x180A) in peripheral mode, and Windows reserves 0x180A for itself, so in practice
 * the DIS needs a Linux host (e.g. a Raspberry Pi). See
 * docs/relay/MACOS_BLE_PERIPHERAL_LIMITATION.md.
 *
 * This module is intentionally **BLE-free** (no `@stoprocent/bleno` import) so the
 * resolve/gating logic can be unit-tested without Bluetooth.
 */

/** The five DIS fields the companion app reads after connecting. */
export interface DeviceInformation {
  manufacturerName: string;
  modelNumber: string;
  hardwareRevision: string;
  firmwareRevision: string;
  softwareRevision: string;
}

/**
 * Default DIS identity, captured from a real Return to Dark Tower via BLE
 * sniffing. The firmware revision is the value the app checks; override it (e.g.
 * via `TOWER_DIS_FIRMWARE_REVISION`) if the app reports the tower as out of date.
 */
export const DEFAULT_DEVICE_INFO: Readonly<DeviceInformation> = Object.freeze({
  manufacturerName: 'Restoration Games LLC',
  modelNumber: 'ReturnToDarkTower',
  hardwareRevision: '1.11',
  firmwareRevision: '79556657694099f3ca293f534b9cc5b55bfeaa31',
  softwareRevision: '1.0.0',
});

/**
 * Merge caller overrides over {@link DEFAULT_DEVICE_INFO}. Undefined/omitted
 * fields fall back to the default, so callers can override just the firmware
 * revision (the field the app gates on) and leave the rest.
 */
export function resolveDeviceInfo(overrides?: Partial<DeviceInformation>): DeviceInformation {
  return {
    manufacturerName: overrides?.manufacturerName ?? DEFAULT_DEVICE_INFO.manufacturerName,
    modelNumber: overrides?.modelNumber ?? DEFAULT_DEVICE_INFO.modelNumber,
    hardwareRevision: overrides?.hardwareRevision ?? DEFAULT_DEVICE_INFO.hardwareRevision,
    firmwareRevision: overrides?.firmwareRevision ?? DEFAULT_DEVICE_INFO.firmwareRevision,
    softwareRevision: overrides?.softwareRevision ?? DEFAULT_DEVICE_INFO.softwareRevision,
  };
}

/**
 * Whether the Device Information Service can be exposed on the given platform.
 * macOS (`'darwin'`) cannot (CoreBluetooth blocks 0x180A in peripheral mode).
 * Windows' own Bluetooth can't either, but {@link unsupportedHostReason} stops that
 * host earlier; a Windows host that gets this far drives the adapter directly.
 *
 * @param platform - A `process.platform` value (e.g. `'darwin'`, `'linux'`, `'win32'`).
 */
export function shouldExposeDeviceInfoService(platform: string): boolean {
  return platform !== 'darwin';
}

/**
 * Why this host can't stand in for the tower at all, or null if it can try.
 *
 * Windows' own Bluetooth advertises the PC's name, and apps can't change it, while the
 * official app looks for the exact name `ReturnToDarkTower`. Windows also refuses to
 * publish 0x180A (Bluetooth error 5), so the app couldn't read the firmware revision.
 * With a serial (UART) adapter configured, bleno bypasses Windows' Bluetooth.
 *
 * @param platform - A `process.platform` value.
 * @param env - The environment bleno reads to pick its driver.
 */
export function unsupportedHostReason(
  platform: string,
  env: Record<string, string | undefined>,
): string | null {
  if (platform !== 'win32') return null;
  if (env['BLUETOOTH_HCI_SOCKET_UART_PORT'] || env['BLUETOOTH_HCI_SOCKET_FORCE_UART']) return null;
  return (
    "Windows can't stand in for the tower: it doesn't let the relay use the tower's Bluetooth " +
    'name or answer the firmware check, so the official app would never connect. Run the relay ' +
    'on Linux, such as a Raspberry Pi. See ' +
    'https://github.com/ChessMess/UltimateDarkTower/blob/main/docs/relay/SETUP.md#windows'
  );
}
