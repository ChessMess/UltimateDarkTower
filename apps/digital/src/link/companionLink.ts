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
 * | table → companion | `ready`  | repeats each second until answered; `game`: the one it has, or null; `plays`: the expansions it can |
 * | companion → table | `load`   | `game`: its name, `state`: a kept `GameSession`, or null for a new one |
 * | companion → table | `setup`  | a new game's `CompanionSetup`. Ignored by a game that has one |
 * | companion → table | `foe`    | a foe, the adversary or a token arrives: `CompanionFoe`. Its `id` tells a repeat |
 * | companion → table | `gone`   | `id`: a foe's token, as in `state`: it was defeated, and leaves the board |
 * | companion → table | `monuments` | `states`: 0 not built, 1 built or 2 destroyed, by Monument id |
 * | companion → table | `quests` | `open`: the quest and dungeon tokens still in play, as [marker, space or null]. Others come off |
 * | companion → table | `status` | `levels`: 0 panicked to 4 lethal, by foe id |
 * | companion → table | `drops`  | `allowed`: whether the game would take a skull now. `battle`: a battle is on, and a skull that ended the turn would end it |
 * | companion → table | `battle` | a battle is on: `id`, `foe`, `traits` as they now are, `spent`, and what the companion counts: `left` (null until it can), `more`: whether a card would still add to it, and `hero` once it's settled who fights. Without an `id`, none is on |
 * | table → companion | `advantages` | `game`, `id`: the battle's, `hero` and `heroes` ([id, name]), `count`: what that hero has against the foe, null if not at it, `cap`: their limit, `foes`: the tokens of its kind they can reach |
 * | table → companion | `extra`  | `game`, `id`, `count`: a card was spent for this many more, `instead`: of all others |
 * | companion → table | `over`   | `won`: the game has ended, and how |
 * | companion → table | `turn`   | `month`, `turn`: where the game is |
 * | table → companion | `state`  | `game`, `state`: the whole `GameSession`, on every change, and `foe`: the last one's `id` |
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
import { log } from '@/log';
import type { Fight } from '@/lib/advantages';
import { FOE_CARDS, type AdvantageType } from '@/lib/udtData';
import type { ExpansionId, GameSession, PowerCount } from '@/session';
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

/** What a new game starts from: this package's ids, and building kinds. The players' heroes are chosen here. */
export interface CompanionSetup {
  seed: string;
  difficulty: string;
  players: number;
  adversary: string;
  /** Of levels 2, 3 and 4. */
  foes: string[];
  skulls: { on: string[]; each: number };
  /** Covenant games only: the foundations, which replace the buildings there. */
  monuments?: { id: string; location: string }[];
  /** Alliances games only: how many of the 24 skulls are power skulls, by kind. */
  power?: PowerCount;
}

const TRAITS = new Set<unknown>(FOE_CARDS.flatMap((c) => c.traits));
const PLAYS: ExpansionId[] = ['covenant', 'alliances'];

export interface CompanionFoe {
  id: string;
  foe: string;
  location: string;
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
  /** Lays out a new game. Anything not known here is refused. */
  setup(setup: Partial<CompanionSetup>): void;
  foe(foe: CompanionFoe): void;
  gone(tokenId: string): void;
  turn(month: number, turn: number): void;
  status(levels: Record<string, unknown>): void;
  monuments(states: Record<string, unknown>): void;
  quests(open: unknown[]): void;
  onDrops(allowed: boolean, battle: boolean): void;
  over(won: boolean): void;
  /** The companion's battle, or null when it's over. */
  battle(fight: Fight | null): void;
  /** What the fighting hero has in it, or null while there's no board to read. */
  advantages(): {
    hero: string;
    heroes: string[][];
    count: number | null;
    cap: number;
    foes: string[];
  } | null;
}

/** Without the games and packets in it: the saves are logged apart, and the companion knows its packets. */
function logMessage(way: 'sent' | 'heard', message: object): void {
  const { rtdt: _, type, state: _state, data: _data, ...rest } = message as Record<string, unknown>;
  log('link', `${way} ${String(type)}`, rest);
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
  private lastFoe: string | undefined;
  private sharing: ReturnType<typeof setTimeout> | undefined;
  private fight: string | null = null;
  private counted = '';

  /** So that `ready`, said each second, is logged once. */
  private said = '';

  constructor(private readonly host: LinkHost) {}

  /** The companion's name for the game. */
  get name(): string | null {
    return this.game;
  }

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
    const ask = () => this.post({ type: 'ready', game: this.game, plays: PLAYS });
    ask();
    this.pinging = setInterval(ask, 1000);
  }

  /** Something changed here: share it once things are quiet. */
  changed(): void {
    if (this.game === null) return;
    this.count();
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
    this.post({ type: 'state', game: this.game, state, foe: this.lastFoe });
  }

  /** During a battle, tell the companion what its hero has, whenever that changes. */
  private count(): void {
    if (this.game === null || this.fight === null) return;
    const now = this.host.advantages();
    const text = JSON.stringify(now);
    if (!now || text === this.counted) return;
    this.counted = text;
    this.post({ type: 'advantages', game: this.game, id: this.fight, ...now });
  }

  /** A card was spent for more in the battle. */
  extra(count: number, instead = false): void {
    if (this.fight !== null)
      this.post({ type: 'extra', game: this.game, id: this.fight, count, instead });
  }

  private battle(m: { [key in keyof Fight]?: unknown } & { spent?: unknown }): void {
    const on = typeof m.id === 'string' && typeof m.foe === 'string' && Array.isArray(m.traits);
    const id = on ? (m.id as string) : null;
    // Asked again, as after either page reloads, it's told again.
    this.counted = '';
    this.fight = id;
    this.host.battle(
      id === null
        ? null
        : {
            id,
            foe: m.foe as string,
            traits: (m.traits as unknown[]).filter((t): t is AdvantageType => TRAITS.has(t)),
            left: Number.isInteger(m.left) ? (m.left as number) : null,
            more: m.more === true,
            fresh: m.spent === 0,
            ...(typeof m.hero === 'string' && { hero: m.hero }),
          },
    );
    this.count();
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
    if (event.origin !== this.host.origin) return;
    const message = event.data as {
      rtdt?: unknown;
      type?: unknown;
      data?: unknown;
      open?: unknown;
      game?: unknown;
      state?: unknown;
      allowed?: unknown;
      battle?: unknown;
      won?: unknown;
      month?: unknown;
      turn?: unknown;
      states?: unknown;
      levels?: unknown;
      id?: unknown;
    };
    if (message?.rtdt !== 1) return;
    // A page's last message, sent as it reloads, can arrive with no sender.
    if (event.source !== this.host.opener && !(event.source === null && message.type === 'closed'))
      return;
    if (!this.sound) return log('ignored', `heard ${message.type}`, { why: 'not started yet' });
    logMessage('heard', message);
    if (message.type === 'closed') return this.ready();
    if (message.type === 'load') return this.load(message.game, message.state);
    if (message.type === 'setup') return this.host.setup(event.data as Partial<CompanionSetup>);
    if (message.type === 'foe') return this.foe(event.data as object);
    if (message.type === 'gone' && typeof message.id === 'string') {
      this.host.gone(message.id);
      return this.share();
    }
    if (message.type === 'turn') {
      const { month, turn } = message;
      if (
        Number.isInteger(month) &&
        Number.isInteger(turn) &&
        Math.min(month as number, turn as number) > 0
      )
        this.host.turn(month as number, turn as number);
      return;
    }
    if (message.type === 'status' && message.levels && typeof message.levels === 'object')
      return this.host.status(message.levels as Record<string, unknown>);
    if (message.type === 'monuments' && message.states && typeof message.states === 'object')
      return this.host.monuments(message.states as Record<string, unknown>);
    if (message.type === 'quests' && Array.isArray(message.open))
      return this.host.quests(message.open);
    if (message.type === 'battle') return this.battle(event.data as object);
    if (message.type === 'over' && typeof message.won === 'boolean')
      return this.host.over(message.won);
    if (message.type === 'drops')
      return this.host.onDrops(message.allowed === true, message.battle === true);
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

  private foe({ id, foe, location }: { id?: unknown; foe?: unknown; location?: unknown }): void {
    if (typeof id !== 'string' || typeof foe !== 'string' || typeof location !== 'string') return;
    this.host.foe({ id, foe, location });
    this.lastFoe = id;
    // At once, so the companion knows it needn't send this one again.
    this.shared = '';
    this.share();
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
    if (message.type !== 'ready' || this.said !== 'ready') logMessage('sent', message);
    this.said = message.type;
    this.host.opener.postMessage({ rtdt: 1, ...message }, this.host.origin);
  }

  private setStatus(status: CompanionStatus): void {
    if (status === this.status) return;
    this.status = status;
    this.host.onStatus(status);
  }
}
