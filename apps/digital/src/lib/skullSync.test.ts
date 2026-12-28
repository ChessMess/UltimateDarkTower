import { describe, expect, it, vi } from 'vitest';
import type { SkullPose } from 'ultimatedarktowerdisplay/physics';
import { placeSkulls, sideOf, syncSkulls } from './skullSync';

function fakeHandle() {
  return { dropSkull: vi.fn(), clearSkulls: vi.fn() };
}

describe('syncSkulls', () => {
  it('drops one skull per increment', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 0, 3);
    expect(prev).toBe(3);
    expect(handle.dropSkull).toHaveBeenCalledTimes(3);
    expect(handle.clearSkulls).not.toHaveBeenCalled();
  });

  it('drops only the delta on a further increment', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 3, 4);
    expect(prev).toBe(4);
    expect(handle.dropSkull).toHaveBeenCalledTimes(1);
  });

  it('clears and drops nothing when the count resets to zero', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 4, 0);
    expect(prev).toBe(0);
    expect(handle.clearSkulls).toHaveBeenCalledTimes(1);
    expect(handle.dropSkull).not.toHaveBeenCalled();
  });

  it('clears and replays from zero when the count decreases but is nonzero', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 4, 2);
    expect(prev).toBe(2);
    expect(handle.clearSkulls).toHaveBeenCalledTimes(1);
    expect(handle.dropSkull).toHaveBeenCalledTimes(2);
  });

  it('does nothing when the count is unchanged', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 3, 3);
    expect(prev).toBe(3);
    expect(handle.dropSkull).not.toHaveBeenCalled();
    expect(handle.clearSkulls).not.toHaveBeenCalled();
  });

  it('always clears on a reset to zero, even if prev already reads zero', () => {
    const handle = fakeHandle();
    const prev = syncSkulls(handle, 0, 0);
    expect(prev).toBe(0);
    expect(handle.clearSkulls).toHaveBeenCalledTimes(1);
    expect(handle.dropSkull).not.toHaveBeenCalled();
  });
});

describe('placeSkulls', () => {
  const pose = (id: number): SkullPose => ({ id, position: [0, id, 0], rotation: [0, 0, 0, 1] });

  it('puts back the skulls whose places are known and drops in the rest', () => {
    const handle = { dropSkull: vi.fn(), restoreSkulls: vi.fn() };
    placeSkulls(handle, [pose(1), pose(2)], 3);
    expect(handle.restoreSkulls).toHaveBeenCalledWith([pose(1), pose(2)]);
    expect(handle.dropSkull).toHaveBeenCalledTimes(1);
  });

  it('drops in the doom skulls whose places are not known, in black', () => {
    const handle = { dropSkull: vi.fn(), restoreSkulls: vi.fn(), clearSkulls: vi.fn() };
    syncSkulls(handle, 0, 1, ['doom']);
    const color = handle.dropSkull.mock.calls[0][0].color;
    placeSkulls(handle, [pose(1), { ...pose(2), color }], 4, ['doom', 'doom']);
    expect(handle.dropSkull.mock.calls.slice(1)).toEqual([[{ color }], []]);
  });

  it('never makes more skulls than the game has', () => {
    const handle = { dropSkull: vi.fn(), restoreSkulls: vi.fn() };
    placeSkulls(handle, [pose(1), pose(2)], 1);
    expect(handle.restoreSkulls).toHaveBeenCalledWith([pose(1)]);
    expect(handle.dropSkull).not.toHaveBeenCalled();
  });
});

it('knows which side of the tower a skull is on', () => {
  expect(sideOf([0.1, 0, 0.9])).toBe('north');
  expect(sideOf([-0.9, 0, 0.1])).toBe('east');
  expect(sideOf([-0.1, 0, -0.9])).toBe('south');
  expect(sideOf([0.9, 0, -0.1])).toBe('west');
});
