/**
 * The link to a companion app: a web page that runs the game and opened this one with `window.open`,
 * passing its own address as `?companion=<origin>`. The table then acts as its tower. Without that
 * parameter and an opener, every export here does nothing.
 *
 * Messages are `{ rtdt: 1, type, … }`, sent only to the companion's address and accepted only from
 * the window that opened this one.
 *
 * | Direction         | type     | Data                                          |
 * | ----------------- | -------- | --------------------------------------------- |
 * | table → companion | `ready`  | repeats each second until answered; `game`: the one it has, or null |
 * | companion → table | `load`   | `game`: its name, `state`: a kept `GameSession`, or null for a new one |
 * | table → companion | `state`  | `game`, and `state`: the whole `GameSession`, on every change |
 * | companion → table | `packet` | `data`: the bytes written to a real tower     |
 * | companion → table | `seals`  | `open`: every open seal, as [level, side]     |
 * | table → companion | `skull`  | a skull was dropped                           |
 * | companion → table | `closed` | the companion is gone, or has let go of it    |
 *
 * The companion keeps the game: this page doesn't save a linked one itself (`main.tsx`). `game` ties
 * each `state` to its `load`, so a blank or older table never replaces what the companion holds.
 */
import { TOWER_COMMANDS, rtdt_unpack_state, type TowerState } from 'ultimatedarktower';
import type { TowerRenderView } from 'ultimatedarktowerdisplay';
import type { GameSession } from '@/session';
import type { SealRef, TowerStateSource } from '@/sources/types';

const LEVELS = ['top', 'middle', 'bottom'] as const;
const SIDES = ['north', 'east', 'south', 'west'] as const;
/** The light sequence of a drum turn. It loops until another packet, where a real tower ends it itself. */
const ROTATION_SEQUENCE = 15;
/** Longer than the longest turn the 3D drums make. */
export const ROTATION_MS = 2400;

/** How long to wait for more changes before sharing them. */
const SHARE_MS = 250;

/** `unreadable`: the companion kept a game this version can't open. It stays as it is there. */
export type CompanionStatus = 'off' | 'waiting' | 'connected' | 'unreadable';

/** The companion's address from the page URL, or null when this page isn't linked to one. */
export function companionOrigin(search: string, hasOpener: boolean): string | null {
  const given = new URLSearchParams(search).get('companion');
  if (!given || !hasOpener) return null;
  try {
    const { origin } = new URL(given);
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

export interface LinkHost {
  opener: Pick<Window, 'postMessage'>;
  origin: string;
  source: TowerStateSource;
  /** Loaded late, so the sound tables stay out of the first download. */
  loadSounds(): Promise<typeof import('./sounds')>;
  onStatus(status: CompanionStatus): void;
  /** Opens a kept game, or a new one for null. Throws if it can't be read. */
  load(state: unknown): void;
  /** The whole game as it stands, or null while there's none to read. */
  capture(): GameSession | null;
}

export class CompanionLink {
  private view: TowerRenderView | null = null;
  private audioView: TowerRenderView | null = null;
  private sound = false;
  private playing: { stop: () => void } | null = null;
  private status: CompanionStatus = 'off';
  private pinging: ReturnType<typeof setInterval> | undefined;
  private rotating: ReturnType<typeof setTimeout> | undefined;

  /** The game the companion opened here; null before, and nothing is shared. */
  private game: string | null = null;
  private shared = '';
  private sharing: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly host: LinkHost) {}

  /** Call from a click: browsers keep a page silent until one. */
  start(): void {
    this.sound = true;
    this.paint(this.view);
    this.ready();
  }

  /** Says `ready` until the companion answers: on start, when it reloads, and after a game loads here. */
  ready(): void {
    if (!this.sound) return;
    this.setStatus('waiting');
    clearInterval(this.pinging);
    this.post({ type: 'ready', game: this.game });
    this.pinging = setInterval(() => this.post({ type: 'ready', game: this.game }), 1000);
  }

  /** Something changed here: share it once things are quiet. */
  changed(): void {
    if (this.game === null) return;
    clearTimeout(this.sharing);
    this.sharing = setTimeout(() => this.share(), SHARE_MS);
  }

  /** Give the companion the game as it stands, if it differs from what it was last given. */
  share(): void {
    clearTimeout(this.sharing);
    if (this.game === null) return;
    const state = this.host.capture();
    if (!state) return;
    // A capture stamps the time, which alone is no change.
    const now = JSON.stringify({ ...state, meta: { ...state.meta, updatedAt: '' } });
    if (now === this.shared) return;
    this.shared = now;
    this.post({ type: 'state', game: this.game, state });
  }

  /** The 3D tower as it now is; it's rebuilt when popped out, and each new one needs its sound turned on. */
  paint(view: TowerRenderView | null): void {
    this.view = view;
    if (!view || !this.sound || view === this.audioView) return;
    // Enabled at once, inside the click where there is one; the sounds' addresses follow.
    // No drum sound until then: the default's address fails to load.
    view.applyAudioConfig({ enabled: true, drumRotationUrl: null });
    this.audioView = view;
    void this.host.loadSounds().then(({ audioConfig }) => view.applyAudioConfig(audioConfig));
  }

  skull(): void {
    this.post({ type: 'skull' });
  }

  receive(event: Pick<MessageEvent, 'data' | 'origin' | 'source'>): void {
    if (!this.sound || event.origin !== this.host.origin) return;
    const message = event.data as {
      rtdt?: unknown;
      type?: unknown;
      data?: unknown;
      open?: unknown;
      game?: unknown;
      state?: unknown;
    };
    if (message?.rtdt !== 1) return;
    // A page's last message, sent as it reloads, can arrive with no sender.
    if (event.source !== this.host.opener && !(event.source === null && message.type === 'closed'))
      return;
    if (message.type === 'closed') return this.ready();
    if (message.type === 'load') return this.load(message.game, message.state);
    if (message.type === 'packet' && Array.isArray(message.data)) this.packet(message.data);
    else if (message.type === 'seals' && Array.isArray(message.open)) this.seals(message.open);
    else return;
    clearInterval(this.pinging);
    if (this.status !== 'unreadable') this.setStatus('connected');
  }

  private load(game: unknown, state: unknown): void {
    if (typeof game !== 'string') return;
    clearInterval(this.pinging);
    clearTimeout(this.sharing);
    this.game = null;
    try {
      this.host.load(state ?? null);
    } catch (err) {
      console.error('Could not open the game the companion kept', err);
      return this.setStatus('unreadable');
    }
    this.game = game;
    this.shared = '';
    this.setStatus('connected');
    this.changed();
  }

  private packet(data: unknown[]): void {
    if (!data.every((b) => Number.isInteger(b) && (b as number) >= 0 && (b as number) <= 255))
      return;
    const bytes = data as number[];
    const { source } = this.host;
    if (bytes[0] === TOWER_COMMANDS.calibration) {
      // The display runs the drums' sweep itself; the command is no part of the tower's state.
      const state = { ...source.getState(), command: TOWER_COMMANDS.calibration };
      this.view?.applyState(state);
      void this.host.loadSounds().then(({ playCalibration }) => playCalibration());
      return;
    }
    if (bytes.length !== 20) return;
    clearTimeout(this.rotating);
    const state: TowerState = rtdt_unpack_state(Uint8Array.from(bytes.slice(1)));
    const { sample, volume } = state.audio;
    // Played apart from the state: the next packet, usually silent, would cut it off.
    state.audio = { sample: 0, loop: false, volume };
    // The table counts its own skulls. The packet's count is the companion's.
    state.beam.count = source.getSkullDropCount();
    source.load(state, source.getBrokenSeals());
    if (sample) {
      // A tower plays one sound at a time.
      this.playing?.stop();
      this.playing = this.view?.playSample(sample, { volume }) ?? null;
    }
    if (state.led_sequence === ROTATION_SEQUENCE) {
      this.rotating = setTimeout(
        () => source.load({ ...source.getState(), led_sequence: 0 }, source.getBrokenSeals()),
        ROTATION_MS,
      );
    }
  }

  private seals(open: unknown[]): void {
    const seals: SealRef[] = [];
    for (const pair of open) {
      if (!Array.isArray(pair)) continue;
      const level = LEVELS[pair[0] as number];
      const side = SIDES[pair[1] as number];
      if (level && side) seals.push({ level, side });
    }
    this.host.source.load(this.host.source.getState(), seals);
  }

  private post(message: { type: string; [data: string]: unknown }): void {
    this.host.opener.postMessage({ rtdt: 1, ...message }, this.host.origin);
  }

  private setStatus(status: CompanionStatus): void {
    if (status === this.status) return;
    this.status = status;
    this.host.onStatus(status);
  }
}
