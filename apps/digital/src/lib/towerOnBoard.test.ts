import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { anchorToWorld } from 'ultimatedarktowerdisplay';
import { BOARD_SPOTS } from 'ultimatedarktowerdata';
import { BOARD_LOCATIONS, GLYPHS } from '@/lib/udtData';
import { KINGDOMS } from '@/features/board/boardData';
import { glyphsFacing } from './glyphs';
import { sideOf } from './skullSync';

// The display package keeps these to itself. A glob reaches them without type-checking its source under this app's rules.
const { DRUM_RADIANS_PER_SIDE, SIDE_AZIMUTH, computeRedLightPosition } = Object.assign(
  {},
  ...Object.values(
    import.meta.glob('../../../../packages/display/src/3d/{constants,utils}.ts', { eager: true }),
  ),
) as {
  DRUM_RADIANS_PER_SIDE: number;
  SIDE_AZIMUTH: Record<string, number>;
  computeRedLightPosition: (layer: number, light: number, r: number) => { x: number; z: number };
};

// The 3D tower must stand on the board the right way round: every side over its own kingdom.
const LEVELS = ['top', 'middle', 'bottom'] as const;
const disc = { center: new Vector3(), radius: 1, topY: 0 };
const flat = (x: number, z: number) => new Vector3(x, 0, z).normalize();

/** The way from the tower to the middle of a kingdom's spaces. */
const toKingdom = (side: string) => {
  const sum = new Vector3();
  for (const { name, kingdom } of BOARD_LOCATIONS) {
    const at = BOARD_SPOTS[name]?.find((spot) => spot.at)?.at;
    if (kingdom === side && at) sum.add(anchorToWorld(at, disc));
  }
  return flat(sum.x, sum.z);
};

/** The real model's seals, from the glTF's JSON chunk. */
const glb = readFileSync('../../packages/assets/models/tower.glb');
const { nodes } = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12))) as {
  nodes: { name: string; translation?: [number, number, number] }[];
};

it.each(KINGDOMS)('has its %s side over that kingdom', (side) => {
  const way = toKingdom(side);
  const i = KINGDOMS.indexOf(side);
  for (const level of LEVELS) {
    const [x, , z] = nodes.find((n) => n.name === `seal_${side}_${level}`)!.translation!;
    expect(flat(x, z).dot(way)).toBeGreaterThan(0.9);
    expect(sideOf([x, 0, z])).toBe(side);
    const light = computeRedLightPosition(LEVELS.indexOf(level), i, 1);
    expect(flat(light.x, light.z).dot(way)).toBeGreaterThan(0.9);
  }
  // Where the camera goes to look at this side.
  const angle = SIDE_AZIMUTH[side];
  expect(flat(Math.sin(angle), Math.cos(angle)).dot(way)).toBeGreaterThan(0.9);
  // Corner lights run NE, SE, SW, NW: light i stands between side i and the next.
  const next = toKingdom(KINGDOMS[(i + 1) % 4]);
  for (const layer of [3, 4, 5]) {
    const { x, z } = computeRedLightPosition(layer, i, 1);
    expect(flat(x, z).dot(way)).toBeGreaterThan(0.4);
    expect(flat(x, z).dot(next)).toBeGreaterThan(0.4);
  }
});

it.each([0, 1, 2, 3])('turns each glyph over the kingdom the text names, drums at %i', (at) => {
  const open = LEVELS.flatMap((level) => KINGDOMS.map((side) => ({ level, side })));
  for (const { name, side: home } of Object.values(GLYPHS)) {
    const named = KINGDOMS.filter((k) => glyphsFacing(k, [at, at, at], open).includes(name));
    expect(named).toHaveLength(1);
    const glyph = flat(0, home === 'north' ? 1 : -1);
    glyph.applyAxisAngle(new Vector3(0, 1, 0), at * DRUM_RADIANS_PER_SIDE);
    expect(glyph.dot(toKingdom(named[0]))).toBeGreaterThan(0.9);
  }
});
