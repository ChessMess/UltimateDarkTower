import { describe, it, expect } from 'vitest';
import { createPlayerBoard } from './factory';
import {
  GEAR_CAP,
  activeVirtueCount,
  isCorruptionLoss,
  listIsFull,
  withListAdded,
  withListRemoved,
  withResource,
  withVirtueGone,
  withVirtueToggled,
} from './playerBoard';

const board = () => createPlayerBoard('relic-hunter', 'east');

describe('createPlayerBoard', () => {
  it('starts with base-game resources and empty collections', () => {
    const pb = board();
    expect(pb).toMatchObject({ warriors: 7, spirit: 1, corruptions: [], potions: [] });
    expect(pb.treasures).toEqual([]);
    expect(pb.gear).toEqual([]);
    expect(pb.questItems).toEqual([]);
    expect(pb.companions).toEqual([]);
    expect(pb.virtues.hero).toHaveLength(3);
    expect(pb.virtues.hero.every((v) => !v.active)).toBe(true);
    expect(pb.virtues.kingdom).toEqual({ id: 'kingdom', active: true });
  });
});

describe('withResource', () => {
  it('adjusts a pool and never goes below zero', () => {
    expect(withResource(board(), 'warriors', 2).warriors).toBe(9);
    expect(withResource(board(), 'spirit', -5).spirit).toBe(0);
    expect(withResource(board(), 'spores', 1).spores).toBe(1);
  });
  it('counts a 3rd corruption as the loss', () => {
    expect(isCorruptionLoss({ ...board(), corruptions: ['Lost', 'Weak'] })).toBe(false);
    expect(isCorruptionLoss({ ...board(), corruptions: ['Lost', 'Weak', 'Cruel'] })).toBe(true);
  });
});

describe('labeled lists', () => {
  it('adds trimmed labels and ignores blanks', () => {
    let pb = withListAdded(board(), 'gear', '  Sword  ');
    pb = withListAdded(pb, 'gear', '   ');
    expect(pb.gear).toEqual(['Sword']);
  });
  it('enforces the gear cap', () => {
    let g = board();
    for (let i = 0; i < GEAR_CAP + 2; i++) g = withListAdded(g, 'gear', `G${i}`);
    expect(g.gear).toHaveLength(GEAR_CAP);
    expect(listIsFull(g, 'gear')).toBe(true);
  });
  it('leaves quest items and companions uncapped', () => {
    let pb = board();
    for (let i = 0; i < 9; i++) pb = withListAdded(pb, 'questItems', `Q${i}`);
    expect(pb.questItems).toHaveLength(9);
    expect(listIsFull(pb, 'questItems')).toBe(false);
  });
  it('removes by index', () => {
    let pb = withListAdded(withListAdded(board(), 'companions', 'A'), 'companions', 'B');
    pb = withListRemoved(pb, 'companions', 0);
    expect(pb.companions).toEqual(['B']);
  });
});

describe('withVirtueGone', () => {
  it('takes an active virtue out of the game, and brings it back active', () => {
    const on = board();
    const out = withVirtueGone(on, 'kingdom');
    expect(out.virtues.kingdom).toMatchObject({ active: false, gone: true });
    expect(activeVirtueCount(out)).toBe(activeVirtueCount(on) - 1);
    expect(withVirtueGone(out, 'kingdom')).toEqual(on);
  });
});

describe('withVirtueToggled', () => {
  it('flips a hero tile by index and the kingdom tile, which starts active', () => {
    let pb = withVirtueToggled(board(), 1);
    expect(pb.virtues.hero[1].active).toBe(true);
    expect(activeVirtueCount(pb)).toBe(2);

    pb = withVirtueToggled(pb, 'kingdom');
    expect(pb.virtues.kingdom.active).toBe(false);
    expect(activeVirtueCount(pb)).toBe(1);

    pb = withVirtueToggled(pb, 1);
    expect(pb.virtues.hero[1].active).toBe(false);
    expect(activeVirtueCount(pb)).toBe(0);
  });
});
