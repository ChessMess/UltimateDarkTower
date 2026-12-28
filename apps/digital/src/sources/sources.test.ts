import { describe, expect, it } from 'vitest';
import {
  adversaryOf,
  BoardStateController,
  buildingAt,
  foesOf,
  markersAt,
  monumentAt,
  skullsAt,
  type FoeStatus,
} from 'ultimatedarktowerboard';
import { ManualTowerSource } from './ManualTowerSource';
import { ManualBoardSource } from './ManualBoardSource';
import { doomAt, skullsLeft } from '@/session';

describe('ManualTowerSource', () => {
  it('starts calibrated with zero skulls', () => {
    const tower = new ManualTowerSource();
    expect(tower.getSkullDropCount()).toBe(0);
    expect(tower.getState().drum.every((d) => d.calibrated)).toBe(true);
  });

  it('increments the skull-drop count and notifies subscribers', () => {
    const tower = new ManualTowerSource();
    const seen: number[] = [];
    tower.subscribe(() => seen.push(tower.getSkullDropCount()));
    tower.dropSkull();
    tower.dropSkull();
    expect(tower.getSkullDropCount()).toBe(2);
    expect(seen).toEqual([0, 1, 2]); // initial emit + two drops
  });

  it('tracks broken seals and restores them', () => {
    const tower = new ManualTowerSource();
    tower.breakSeal({ level: 'top', side: 'north' });
    tower.breakSeal({ level: 'top', side: 'north' }); // idempotent
    expect(tower.getBrokenSeals()).toHaveLength(1);
    tower.restoreSeal({ level: 'top', side: 'north' });
    expect(tower.getBrokenSeals()).toHaveLength(0);
  });
});

describe('ManualBoardSource', () => {
  it('places a foe through the controller and reflects it in state', () => {
    const controller = new BoardStateController();
    const board = new ManualBoardSource(controller);
    board.placeFoe('shadow-wolves-1', 'shadow-wolves', 'Broken Lands', 'ready');
    const foe = board.getState().tokens['shadow-wolves-1'];
    expect(foe?.location).toBe('Broken Lands');
    expect(foe?.art).toBe('shadow-wolves');
  });

  it('emits to subscribers on board change', () => {
    const controller = new BoardStateController();
    const board = new ManualBoardSource(controller);
    let changes = 0;
    board.subscribe(() => changes++);
    board.placeFoe('brigands-1', 'brigands', 'Broken Lands');
    expect(changes).toBeGreaterThanOrEqual(2); // initial emit + change
  });

  it('accepts all five foe statuses (UDT lib extended from 3 → 5)', () => {
    // Regression guard: the official game's full status track must be usable here.
    const all: FoeStatus[] = ['panicked', 'unsteady', 'ready', 'savage', 'lethal'];
    const controller = new BoardStateController();
    const board = new ManualBoardSource(controller);
    all.forEach((status, i) => board.placeFoe(`foe-${i}`, 'brigands', 'Broken Lands', status));
    expect(foesOf(board.getState()).map((f) => f.data?.status)).toEqual(all);
  });
});

describe('ManualBoardSource — PRD-02 board actions', () => {
  const make = () => new ManualBoardSource(new BoardStateController());

  it('destroys a building at the 4th skull, and takes all four with it', () => {
    const board = make();
    board.addSkull('Dayside', 3);
    expect(skullsAt(board.getState(), 'Dayside')).toBe(3);
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(false);
    board.addSkull('Dayside'); // 4th skull
    expect(skullsAt(board.getState(), 'Dayside')).toBe(0);
    expect(skullsLeft(board.getState(), 0)).toBe(24 - 4);
    board.restoreBuilding('Dayside');
    expect(skullsLeft(board.getState(), 0)).toBe(24);
    board.destroyBuilding('Dayside');
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(true);
  });

  it('does not auto-restore a destroyed building when skulls are removed', () => {
    const board = make();
    board.addSkull('Dayside', 4);
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(true);
    board.removeSkull('Dayside'); // a no-op on an already-empty stack; destroy is one-way regardless
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(true);
  });

  it('restoreBuilding is the explicit undo for a destroyed building', () => {
    const board = make();
    board.addSkull('Dayside', 4);
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(true);
    board.restoreBuilding('Dayside');
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(false);
  });

  it('load() normalizes a legacy session: a destroyed building never keeps a full skull stack', () => {
    const board = make();
    // Simulate an old save from before the one-way rule: destroyed AND still holding 4 skulls.
    const controller = new BoardStateController();
    controller.addSkull('Dayside', 4);
    controller.destroyBuilding('Dayside'); // old auto-restore build never zeroed the stack
    board.load(controller.getState());
    expect(buildingAt(board.getState(), 'Dayside').destroyed).toBe(true);
    expect(skullsAt(board.getState(), 'Dayside')).toBe(0);
  });

  it('selects + places the adversary, then clears it', () => {
    const board = make();
    board.setAdversary('ashstrider', 'Broken Lands');
    expect(adversaryOf(board.getState())).toMatchObject({
      id: 'ashstrider',
      location: 'Broken Lands',
    });
    board.clearAdversary();
    expect(adversaryOf(board.getState())).toBeUndefined();
  });

  it('places a hero with its owning kingdom and removes it', () => {
    const board = make();
    board.placeHero('brutal-warlord', 'Radiant Mountains', 'north');
    expect(board.getState().tokens['brutal-warlord']).toMatchObject({
      location: 'Radiant Mountains',
      data: { owner: 'north' },
    });
    board.removeHero('brutal-warlord');
    expect(board.getState().tokens['brutal-warlord']).toBeUndefined();
  });

  it('toggles a space marker on and off', () => {
    const board = make();
    board.setSpaceMarker('Broken Lands', 'wasteland', true);
    expect(markersAt(board.getState(), 'Broken Lands')).toContain('wasteland');
    board.setSpaceMarker('Broken Lands', 'wasteland', false);
    expect(markersAt(board.getState(), 'Broken Lands')).not.toContain('wasteland');
  });

  it('moves a placed foe to a new location', () => {
    const board = make();
    board.placeFoe('sw-1', 'shadow-wolves', 'Broken Lands', 'ready');
    board.moveToken('sw-1', 'Dayside');
    expect(board.getState().tokens['sw-1']?.location).toBe('Dayside');
  });
});

describe('ManualBoardSource — moving the Colossus of Bjorn', () => {
  const colossus = () => {
    const board = new ManualBoardSource(new BoardStateController());
    board.setMonument('Howling Desert', 'colossus-of-bjorn');
    board.addSkull('Howling Desert', 1);
    board.addSkull('Howling Desert', 1, 'doom');
    return board;
  };
  const left = (board: ManualBoardSource) => skullsLeft(board.getState(), 0);

  it('takes its skulls along, and leaves no building behind', () => {
    const board = colossus();
    const before = left(board);
    board.moveColossus('Howling Desert', 'Bone Hills');
    board.addSkull('Howling Desert', 1);
    const state = board.getState();
    expect(monumentAt(state, 'Bone Hills')).toBe('colossus-of-bjorn');
    expect(monumentAt(state, 'Howling Desert')).toBeUndefined();
    expect([skullsAt(state, 'Bone Hills'), doomAt(state, 'Bone Hills')]).toEqual([2, 1]);
    expect(skullsAt(state, 'Howling Desert')).toBe(0);
    expect(left(board)).toBe(before);
  });

  it('takes its skulls out of the game when it is destroyed away from home', () => {
    const board = colossus();
    board.moveColossus('Howling Desert', 'Bone Hills');
    board.addSkull('Bone Hills', 2);
    const state = board.getState();
    expect(Object.values(state.tokens).filter((t) => t.location === 'Bone Hills')).toEqual([]);
    expect(left(board)).toBe(24 - 3); // the doom skull was never in this supply
  });

  it('stays put when the space has a building, but may replace a destroyed one', () => {
    const board = colossus();
    const other = Object.values(board.getState().tokens).find(
      (t) => t.typeId === 'building' && t.location !== 'Howling Desert',
    )!.location;
    board.moveColossus('Howling Desert', other);
    expect(monumentAt(board.getState(), other)).toBeUndefined();
    board.addSkull(other, 4);
    const before = left(board);
    board.moveColossus('Howling Desert', other);
    expect(monumentAt(board.getState(), other)).toBe('colossus-of-bjorn');
    expect(buildingAt(board.getState(), other).destroyed).toBe(false);
    expect(left(board)).toBe(before);
  });
});
