/**
 * AndroidTower with a pretend radio process: no Python, emulator or Bluetooth.
 */

import type { ChildProcessWithoutNullStreams } from 'child_process';
import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import { AndroidTower } from './androidTower';
import { NotificationSynthesizer } from './notificationSynthesizer';

class FakeRadio extends EventEmitter {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  sent: string[] = [];
  constructor() {
    super();
    this.stdin.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().trim().split('\n')) {
        this.sent.push((JSON.parse(line) as { notify: string }).notify);
      }
    });
    this.stdin.on('end', () => this.emit('close', 0));
  }
  kill(): void {
    this.emit('close', null);
  }
  async say(event: string, hex?: string): Promise<void> {
    this.stdout.write(`${JSON.stringify({ event, hex })}\n`);
    await settle();
  }
}

const settle = (ms = 20): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** A state command; byte 1 is arbitrary, 15 is sound, 17 the skull count, 19 the light show. */
const command = (show = 0, skulls = 0): string => {
  const bytes = Buffer.alloc(20);
  bytes[1] = 0x11;
  bytes[15] = 5;
  bytes[17] = skulls;
  bytes[19] = show;
  return bytes.toString('hex');
};
const bytes = (hex: string | undefined): Buffer => Buffer.from(hex ?? '', 'hex');

describe('AndroidTower', () => {
  let radio: FakeRadio;
  let tower: AndroidTower;
  let synth: NotificationSynthesizer;
  let log: string[];

  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    log = [];
    tower = new AndroidTower({
      spawnRadio: () => (radio = new FakeRadio()) as unknown as ChildProcessWithoutNullStreams,
    });
    synth = new NotificationSynthesizer(tower);
    tower.on('command', (data) => synth.onCommand(data));
    tower.on('state-change', (state) => log.push(state));
    tower.on('companion-connected', () => log.push('app in'));
    tower.on('companion-disconnected', () => {
      log.push('app out');
      synth.reset();
    });
    const started = tower.startAdvertising();
    await radio.say('ready');
    await started;
  });

  afterEach(async () => {
    await tower.stopAdvertising();
    synth.destroy();
    vi.restoreAllMocks();
  });

  const connect = async (): Promise<void> => {
    await radio.say('connected');
    await radio.say('subscribed');
  };

  it('sends the battery reading once the app listens, and nothing before', async () => {
    await radio.say('connected');
    expect(synth.dropSkull()).toBe(false);
    await radio.say('subscribed');
    expect(radio.sent).toEqual(['0700000c10']);
    expect(log).toEqual(['advertising', 'connected', 'app in']);
  });

  it('echoes a command with the sound and light show over', async () => {
    await connect();
    await radio.say('command', command());
    const reply = bytes(radio.sent.at(-1));
    expect([reply[0], reply[1], reply[15], reply[19]]).toEqual([0, 0x11, 0, 0]);
  });

  it('keeps a skull that falls while a light show plays', async () => {
    await connect();
    await radio.say('command', command(4));
    expect(radio.sent).toHaveLength(1);
    expect(synth.dropSkull()).toBe(true);
    await settle(1700);
    expect(radio.sent).toHaveLength(3);
    expect(radio.sent.slice(1).map((hex) => bytes(hex)[17])).toEqual([1, 1]);
  });

  it('answers calibration once, and a skull after it keeps the drums calibrated', async () => {
    await connect();
    await radio.say('command', '04');
    await settle(1700);
    expect(radio.sent).toHaveLength(2);
    expect([...bytes(radio.sent[1]).subarray(0, 3)]).toEqual([0x00, 0x10, 0x42]);
    synth.dropSkull();
    await settle();
    const skull = bytes(radio.sent.at(-1));
    expect([skull[1], skull[2], skull[17]]).toEqual([0x10, 0x42, 1]);
  });

  it('starts afresh when the app comes back', async () => {
    await connect();
    synth.dropSkull();
    await radio.say('command', command(4));
    await radio.say('disconnected');
    expect(tower.getLastCommand()).toBeNull();
    const before = radio.sent.length;
    await settle(1700);
    expect(radio.sent).toHaveLength(before);
    expect(log.slice(-2)).toEqual(['app out', 'advertising']);
  });

  it('reports an emulator that closes, and can start again', async () => {
    await connect();
    radio.emit('close', 1);
    expect(log.slice(-2)).toEqual(['app out', 'error']);
    const again = tower.startAdvertising();
    await radio.say('ready');
    await again;
    expect(log.at(-1)).toBe('advertising');
  });

  it('explains a start that fails', async () => {
    await tower.stopAdvertising();
    const closed = tower.startAdvertising();
    radio.emit('close', 1);
    await expect(closed).rejects.toThrow(/Start it first/);
    const missing = tower.startAdvertising();
    radio.emit('error', Object.assign(new Error('spawn uv'), { code: 'ENOENT' }));
    await expect(missing).rejects.toThrow(/needs uv/);
  });
});
