// With the real Rapier: skulls saved from one tower come back in place in another.
import * as THREE from 'three';
import { cloneSkullMesh, paintSkull } from '../../src/physics/SkullSpawner';
import { PhysicsManager } from '../../src/physics/PhysicsManager';
import type { SealIdentifier, TowerPhysicsHooks } from '../../src/types';

const R = 2;
const FRAME = 1 / 60;

/** A tower of one drum: a floor that a dropped skull lands on, with one seal at its edge. */
async function makeTower(broken: SealIdentifier[] = []) {
  const root = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 2));
  drum.name = 'drum_top';
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 1));
  seal.name = 'seal_east_top';
  seal.position.x = 0.5;
  drum.add(seal);
  root.add(drum);
  root.updateMatrixWorld(true);
  let frame: (dt: number) => void = () => {};
  const info = { root, modelRadius: R, modelBottomY: -R, modelTopY: R };
  const hooks: TowerPhysicsHooks = {
    scene: new THREE.Scene(),
    drumNode: (level) => (level === 'top' ? drum : null),
    onFrame: (cb) => {
      frame = cb;
      return () => {};
    },
    onSealsApplied: () => () => {},
    getBrokenSeals: () => broken,
    onStateApplied: () => () => {},
    onModelLoaded: (cb) => {
      cb(info);
      return () => {};
    },
    registerPointerTarget: () => () => {},
    ...info,
  };
  const manager = new PhysicsManager(hooks);
  const run = (seconds: number, each: () => void = () => {}) => {
    for (let t = 0; t < seconds; t += FRAME) {
      each();
      drum.updateMatrixWorld(true);
      frame(FRAME);
    }
  };
  return { manager, drum, run };
}

const offBy = (a: number[], b: number[]) => Math.max(...a.map((n, i) => Math.abs(n - b[i])));

describe('restoring skulls', () => {
  // Drops land at random. Down the middle, none ends at the rim, where turning this square drum would tip it off.
  beforeEach(() => void vi.spyOn(Math, 'random').mockReturnValue(0));
  afterEach(() => void vi.restoreAllMocks());

  it('puts them back where they lay, once the drums are still', async () => {
    const before = await makeTower();
    await before.manager.init();
    before.manager.dropSkull();
    before.run(5);
    const saved = JSON.parse(JSON.stringify(before.manager.getSkullPoses()));
    expect(saved).toHaveLength(1);
    expect(saved[0].position[1]).toBeGreaterThan(0); // on the drum, not the board

    const after = await makeTower([{ side: 'east', level: 'top' }]);
    // Before the physics has even loaded.
    after.manager.restoreSkulls(saved);
    expect(after.manager.getSkullPoses()).toEqual(saved);
    await after.manager.init();
    after.run(1, () => (after.drum.rotation.y += 0.02));
    expect(after.manager.getSkullCounts()).toMatchObject({ total: 0, pending: 1 });
    expect(after.manager.getSkullPoses()).toEqual(saved);

    // A drop meanwhile waits its turn.
    after.manager.dropSkull();
    after.run(0.4); // still falling: once it lands it can knock the other one
    expect(after.manager.getSkullCounts()).toMatchObject({ total: 2, pending: 0 });
    expect(offBy(after.manager.getSkullPoses()[0].position, saved[0].position)).toBeLessThan(0.02);
  });

  it('replaces the skulls that were there, and is cancelled by a clear', async () => {
    const { manager, run } = await makeTower();
    await manager.init();
    manager.dropSkull();
    run(2);
    const saved = manager.getSkullPoses();
    manager.restoreSkulls(saved);
    run(1);
    expect(manager.getSkullCounts().total).toBe(1);
    manager.restoreSkulls(saved);
    manager.clearSkulls();
    run(1);
    expect(manager.getSkullCounts()).toMatchObject({ total: 0, pending: 0 });
  });

  it('keeps a skull’s colour, from before the physics loads to a restore', async () => {
    const before = await makeTower();
    before.manager.dropSkull({ color: 0x111111 });
    before.manager.dropSkull();
    await before.manager.init();
    before.run(1);
    const saved = JSON.parse(JSON.stringify(before.manager.getSkullPoses()));
    expect(saved.map((p: { color?: number }) => p.color)).toEqual([0x111111, undefined]);
    const after = await makeTower();
    await after.manager.init();
    after.manager.restoreSkulls(saved);
    after.run(1);
    expect(after.manager.getSkullPoses().map((p) => p.color)).toEqual([0x111111, undefined]);
  });

  it('paints one skull without touching the others that share its model', () => {
    const material = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
    const template = new THREE.Group().add(new THREE.Mesh(new THREE.SphereGeometry(1), material));
    const color = (o: THREE.Object3D) =>
      ((o.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex();
    const [black, grey] = [cloneSkullMesh(template, 1), cloneSkullMesh(template, 1)];
    expect(paintSkull(black, 0x111111)).toHaveLength(1);
    expect([color(black), color(grey)]).toEqual([0x111111, 0xeeeeee]);
  });
});
