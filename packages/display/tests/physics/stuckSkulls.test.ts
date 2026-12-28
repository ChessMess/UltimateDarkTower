// The real tower and the real Rapier: a skull belongs in one of a drum's openings, never at a glyph or down in the base.
import * as THREE from 'three';
import { PhysicsManager } from '../../src/physics/PhysicsManager';
import type { SkullPose } from '../../src/physics/types';
import type { SealIdentifier, TowerPhysicsHooks } from '../../src/types';
import { loadTower } from './tower';

vi.setConfig({ testTimeout: 60_000 }); // the real model and physics take several seconds on a slow machine

const [NORTH, EAST, SOUTH, WEST] = [0, -90, 180, 90];
/** Each drum's radius and lowest point, how high a skull lies in it, and which ways it's open before it turns. */
const DRUMS = {
  top: { radius: 3.75, bottom: 11.9, lies: 14.2, open: [EAST, WEST] },
  middle: { radius: 4.4, bottom: 6.2, lies: 8.4, open: [EAST, SOUTH, WEST] },
  bottom: { radius: 5, bottom: 0.5, lies: 2.6, open: [EAST, WEST] },
};
const LEVELS = ['top', 'middle', 'bottom'] as const;
const RAD = Math.PI / 180;

async function makeTower(broken: SealIdentifier[] = []) {
  const tower = await loadTower();
  const { root, modelRadius: R } = tower;
  const drums = LEVELS.map((level) => root.getObjectByName(`drum_${level}`)!);
  let frame = (_dt: number): void => {};
  const manager = new PhysicsManager({
    scene: new THREE.Scene(),
    onFrame: (f: typeof frame) => ((frame = f), () => {}),
    onSealsApplied: () => () => {},
    onModelLoaded: (f: (info: object) => void) => (f(tower), () => {}),
    onStateApplied: () => () => {},
    getBrokenSeals: () => broken,
    registerPointerTarget: () => () => {},
  } as unknown as TowerPhysicsHooks);
  await manager.init();
  const run = (frames: number, fps: number, each?: () => void) => {
    for (let i = 0; i < frames; i++) {
      each?.();
      root.updateMatrixWorld(true);
      frame(1 / fps);
    }
  };
  /** Those still in the tower that aren't in an opening of their drum. */
  const astray = () =>
    manager.getSkullPoses().filter(({ id, position }) => {
      if (manager.getSkullIds('onBoard').includes(id)) return false;
      const [x, height, z] = position.map((n) => n * R);
      const y = height - root.position.y;
      const i = LEVELS.findIndex((level) => y > DRUMS[level].bottom);
      if (i < 0 || Math.hypot(x, z) > DRUMS[LEVELS[i]].radius) return true;
      const way = Math.atan2(x, z) - drums[i].rotation.y;
      return !DRUMS[LEVELS[i]].open.some((o) => Math.cos(way - o * RAD) > Math.cos(24 * RAD));
    });
  const pose = (way: number, radius: number, y: number, id = 0): SkullPose => ({
    id,
    position: [
      (Math.sin(way * RAD) * radius) / R,
      (y + root.position.y) / R,
      (Math.cos(way * RAD) * radius) / R,
    ],
    rotation: [0, 0, 0, 1],
  });
  return { manager, drums, run, astray, pose };
}

it.each([60, 8])(
  'keeps skulls in the openings as the drums turn, at %i frames a second',
  async (fps) => {
    const { manager, drums, run, astray, pose } = await makeTower();
    manager.restoreSkulls(
      LEVELS.flatMap((l) =>
        DRUMS[l].open.map((way) => pose(way, DRUMS[l].radius - 0.6, DRUMS[l].lies)),
      ),
    );
    run(120, fps);
    expect(manager.getSkullCounts()).toMatchObject({ total: 7, inTower: 7 });
    const frames = Math.round(fps * 0.95);
    for (let turn = 0; turn < 4; turn++) {
      run(frames, fps, () => drums.forEach((d) => (d.rotation.y -= Math.PI / 2 / frames)));
      // Before there was time to put any back.
      run(1, 60);
      expect(astray()).toEqual([]);
      run(60, fps);
    }
    expect(manager.getSkullCounts().inTower).toBe(7);
  },
);

it.each([
  ['shut', []],
  ['open', [{ side: 'north', level: 'bottom' }]],
] as [string, SealIdentifier[]][])('frees those already stuck, window %s', async (_, broken) => {
  const { manager, run, astray, pose } = await makeTower(broken);
  manager.restoreSkulls([
    pose(NORTH, 5.2, 2.3), // in front of a glyph
    pose(SOUTH, 4.3, 2.8), // behind one
    pose(40, 5, -6.5), // inside the base
  ]);
  run(20, 60);
  expect(astray().length).toBeGreaterThan(0);
  run(600, 60);
  expect(astray()).toEqual([]);
  expect(manager.getSkullCounts()).toMatchObject({ total: 3, inTransit: 0 });
});

it('lets skulls fall no faster while the drums turn', async () => {
  const fall = async (turn: number) => {
    const { manager, drums, run, pose } = await makeTower();
    manager.restoreSkulls([pose(NORTH, 11, 25)]);
    run(20, 60);
    const from = manager.getSkullPoses()[0].position[1];
    run(10, 60, () => drums.forEach((d) => (d.rotation.y -= turn)));
    return from - manager.getSkullPoses()[0].position[1];
  };
  const still = await fall(0);
  expect(still).toBeGreaterThan(0.05);
  expect(await fall(0.03)).toBeCloseTo(still, 2);
});
