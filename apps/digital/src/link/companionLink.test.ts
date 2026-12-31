import { createDefaultTowerState, rtdt_pack_state, type TowerState } from 'ultimatedarktower';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ManualTowerSource } from '@/sources/ManualTowerSource';
import { CompanionLink, ROTATION_MS, companionOrigin } from './companionLink';

const ORIGIN = 'http://companion.example';

function setup() {
  const opener = { postMessage: vi.fn() };
  const source = new ManualTowerSource();
  const view = { applyState: vi.fn(), applyAudioConfig: vi.fn(), playSample: vi.fn() };
  view.playSample.mockReturnValue({ stop: vi.fn() });
  const loadSounds = vi.fn(async () => ({ audioConfig: {}, playCalibration: vi.fn() }));
  const onStatus = vi.fn();
  const load = vi.fn();
  const host = {
    setup: vi.fn(),
    foe: vi.fn(),
    gone: vi.fn(),
    turn: vi.fn(),
    status: vi.fn(),
    monuments: vi.fn(),
    quests: vi.fn(),
    onDrops: vi.fn(),
    over: vi.fn(),
    battle: vi.fn(),
    advantages: vi.fn(),
  };
  const board = { turn: 1 };
  const link = new CompanionLink({
    ...host,
    opener,
    origin: ORIGIN,
    source,
    loadSounds,
    onStatus,
    load,
    capture: () => ({ ...board, meta: { updatedAt: String(Math.random()) } }) as never,
  });
  link.paint(view as never);
  const send = (data: object, origin = ORIGIN, from: unknown = opener) =>
    link.receive({ data: { rtdt: 1, ...data }, origin, source: from as Window });
  const sent = () => opener.postMessage.mock.calls.map(([m]) => (m as { type: string }).type);
  const last = () => opener.postMessage.mock.calls.at(-1)?.[0];
  return { host, link, opener, source, view, send, sent, last, load, onStatus, board };
}

function packet(change: (state: TowerState) => void): number[] {
  const state = createDefaultTowerState();
  change(state);
  const bytes = new Uint8Array(20);
  rtdt_pack_state(bytes.subarray(1), 19, state);
  return [...bytes];
}

describe('companion link', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is off without a companion address and an opener', () => {
    expect(companionOrigin('?companion=http%3A%2F%2Fcompanion.example%2Fx', true)).toBe(ORIGIN);
    expect(companionOrigin('?companion=http%3A%2F%2Fcompanion.example', false)).toBeNull();
    expect(companionOrigin('', true)).toBeNull();
    expect(companionOrigin('?companion=nonsense', true)).toBeNull();
  });

  it('counts a battle’s advantages whenever they change, and names the battle', () => {
    const { link, send, host, last, opener } = setup();
    const posts = (type: string) =>
      opener.postMessage.mock.calls.filter(([m]) => m.type === type).length;
    link.start();
    send({ type: 'load', game: 'g', state: null });
    const now = {
      hero: 'spymaster',
      heroes: [['spymaster', 'Spymaster']],
      count: 3,
      cap: 10,
      foes: [],
    };
    host.advantages.mockImplementation(() => ({ ...now }));
    link.changed();
    expect(posts('advantages')).toBe(0);

    const battle = { type: 'battle', id: 'b', foe: 'oreks', spent: 0, left: null, more: false };
    send({ ...battle, traits: ['Beast', 'Nonsense'] });
    expect(host.battle).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'b', traits: ['Beast'], left: null, fresh: true }),
    );
    expect(last()).toMatchObject({ type: 'advantages', game: 'g', id: 'b', count: 3 });
    link.changed();
    expect(posts('advantages')).toBe(1);
    now.count = 4;
    link.changed();
    expect(last()).toMatchObject({ count: 4 });
    link.extra(2);
    expect(last()).toMatchObject({ type: 'extra', id: 'b', count: 2, instead: false });

    send({ type: 'battle' });
    expect(host.battle).toHaveBeenLastCalledWith(null);
    now.count = 5;
    link.changed();
    link.extra(1);
    expect(posts('extra')).toBe(1);
  });

  it('passes on the setup, foes and drops, and says which foe it placed', () => {
    const { link, send, host, last, opener } = setup();
    const sentReady = () => opener.postMessage.mock.calls[0][0];
    link.start();
    send({ type: 'load', game: 'g', state: null });
    send({ type: 'setup', seed: 'S', players: 2 });
    expect(host.setup).toHaveBeenCalledWith(expect.objectContaining({ seed: 'S', players: 2 }));
    send({ type: 'foe', id: 'a', foe: 'oreks', location: 'Bone Hills' });
    expect(host.foe).toHaveBeenCalledWith({ id: 'a', foe: 'oreks', location: 'Bone Hills' });
    expect(last()).toMatchObject({ type: 'state', game: 'g', foe: 'a' });
    send({ type: 'foe', id: 'b', foe: 7 });
    expect(host.foe).toHaveBeenCalledOnce();
    send({ type: 'gone', id: 'oreks-ca' });
    send({ type: 'gone', id: 7 });
    expect(host.gone.mock.calls).toEqual([['oreks-ca']]);
    send({ type: 'turn', month: 2, turn: 0 });
    send({ type: 'turn', month: '2', turn: 1 });
    send({ type: 'turn', month: 2, turn: 1 });
    expect(host.turn.mock.calls).toEqual([[2, 1]]);
    expect(sentReady()).toMatchObject({ plays: ['covenant', 'alliances'] });
    send({ type: 'monuments', states: null });
    send({ type: 'monuments', states: { 'argent-oak': 1 } });
    expect(host.monuments.mock.calls).toEqual([[{ 'argent-oak': 1 }]]);
    send({ type: 'drops', allowed: 'yes' });
    expect(host.onDrops).toHaveBeenLastCalledWith(false, false);
    send({ type: 'drops', allowed: true, battle: true });
    expect(host.onDrops).toHaveBeenLastCalledWith(true, true);
    send({ type: 'over', won: 'no' });
    send({ type: 'over', won: false });
    expect(host.over.mock.calls).toEqual([[false]]);
  });

  it('says ready until answered, and again when the companion closes', () => {
    const { link, send, sent } = setup();
    link.start();
    vi.advanceTimersByTime(2000);
    expect(sent()).toEqual(['ready', 'ready', 'ready']);
    send({ type: 'seals', open: [] });
    vi.advanceTimersByTime(5000);
    expect(sent()).toHaveLength(3);
    send({ type: 'closed' });
    expect(sent()).toHaveLength(4);
    send({ type: 'seals', open: [] });
    // As it arrives when the companion reloads.
    send({ type: 'closed' }, ORIGIN, null);
    expect(sent()).toHaveLength(5);
  });

  it('ignores any other window or address', () => {
    const { link, source, send } = setup();
    link.start();
    const data = packet((s) => (s.drum[0].position = 2));
    send({ type: 'packet', data }, 'http://elsewhere.example');
    send({ type: 'packet', data }, ORIGIN, {});
    expect(source.getState().drum[0].position).toBe(0);
    send({ type: 'packet', data });
    expect(source.getState().drum[0].position).toBe(2);
  });

  it('keeps its own skull count and plays each sound apart from the state', () => {
    const { link, source, view, send } = setup();
    link.start();
    source.dropSkull();
    send({
      type: 'packet',
      data: packet((s) => {
        s.audio = { sample: 112, loop: false, volume: 1 };
        s.beam.count = 40;
      }),
    });
    expect(source.getSkullDropCount()).toBe(1);
    expect(source.getState().audio.sample).toBe(0);
    expect(view.playSample).toHaveBeenCalledWith(112, { volume: 1 });
    send({ type: 'packet', data: packet(() => {}) });
    expect(view.playSample.mock.results[0]?.value.stop).not.toHaveBeenCalled();
  });

  it('opens exactly the seals named', () => {
    const { link, source, send } = setup();
    link.start();
    source.breakSeal({ level: 'bottom', side: 'west' });
    send({
      type: 'seals',
      open: [
        [1, 0],
        [0, 2],
        [9, 9],
      ],
    });
    expect(source.getBrokenSeals()).toEqual([
      { level: 'middle', side: 'north' },
      { level: 'top', side: 'south' },
    ]);
  });

  it('shares its game only once the companion has opened one, and only when it changed', () => {
    const { link, send, sent, last, load, board } = setup();
    link.start();
    link.changed();
    vi.advanceTimersByTime(300);
    link.share();
    expect(sent()).toEqual(['ready']);

    send({ type: 'load', game: 'a', state: { kept: 1 } });
    expect(load).toHaveBeenCalledWith({ kept: 1 });
    vi.advanceTimersByTime(300);
    expect(last()).toMatchObject({ type: 'state', game: 'a', state: { turn: 1 } });
    link.changed();
    vi.advanceTimersByTime(300);
    expect(sent()).toEqual(['ready', 'state']);

    board.turn = 2;
    link.share();
    expect(last()).toMatchObject({ type: 'state', game: 'a', state: { turn: 2 } });
    link.ready();
    expect(last()).toMatchObject({ type: 'ready', game: 'a' });
  });

  it('never shares over a kept game it could not open', () => {
    const { link, send, sent, load, onStatus } = setup();
    link.start();
    load.mockImplementation(() => {
      throw new Error('older version');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    send({ type: 'load', game: 'a', state: {} });
    send({ type: 'seals', open: [] });
    link.changed();
    vi.advanceTimersByTime(2000);
    expect(sent()).toEqual(['ready']);
    expect(onStatus).toHaveBeenLastCalledWith('unreadable');
  });

  it('runs a calibration, and ends a rotation’s lights once the drums are done', () => {
    const { link, source, view, send } = setup();
    link.start();
    send({ type: 'packet', data: [4] });
    expect(view.applyState).toHaveBeenCalledWith(expect.objectContaining({ command: 4 }));
    send({ type: 'packet', data: packet((s) => (s.led_sequence = 15)) });
    expect(source.getState().led_sequence).toBe(15);
    vi.advanceTimersByTime(ROTATION_MS);
    expect(source.getState().led_sequence).toBe(0);
  });
});
