// glyph.ts — the drums, and the derived glyph-facing mirror the glyph gate reads (§4.4 / §3.4).

import pcg32 from '../pcg32';
import { dir, fault } from './core';
import type { Directive, EngineState, Kingdom, TowerMirror } from './types';

// ---------- glyph gate (§4.4 / §3.4) ----------
// While a REVEALED glyph faces the acting hero's HOME kingdom, the matching action requires 1 spirit,
// else it is blocked. Facing is DERIVED (not observed) from the engine's mirrored drum positions
// and the open seals. The engine carries it in `state.tower.glyphFacing` (kingdom → the glyphs facing it;
// only REVEALED glyphs appear), which is what the gate reads.
export function homeKingdomOf(state: EngineState, heroId: string): Kingdom | undefined {
  const own = (state.kingdoms && state.kingdoms.ownership) || {};
  for (const k of Object.keys(own)) if (own[k] === heroId) return k as Kingdom;
  return undefined;
}
export function deriveGlyphFacing(state: EngineState): TowerMirror['glyphFacing'] {
  return (state.tower && state.tower.glyphFacing) || {};
}
/** The tower's sides clockwise: a drum's position is the side its north face now points to. */
const SIDES = ['north', 'east', 'south', 'west'] as const;
const LEVELS = ['top', 'middle', 'bottom'] as const;
/** Where each glyph sits with the drums at north (UDT GLYPHS). The engine imports no data package. */
const GLYPHS = [
  { glyph: 'cleanse', level: 0, side: 0 },
  { glyph: 'quest', level: 0, side: 2 },
  { glyph: 'battle', level: 1, side: 0 },
  { glyph: 'banner', level: 2, side: 0 },
  { glyph: 'reinforce', level: 2, side: 2 },
];

/** The twelve seals by the id the tower adapters read, "side:level". */
export const SEALS = LEVELS.flatMap((level) => SIDES.map((side) => `${side}:${level}`));

/** Which glyphs show through an open seal, by the kingdom they face. Call after a drum turns or a seal changes. */
export function recomputeGlyphFacing(state: EngineState): TowerMirror['glyphFacing'] {
  if (!state.tower) state.tower = { drums: [0, 0, 0], glyphFacing: {}, calibrated: true };
  const facing: Record<string, string[]> = {};
  for (const g of GLYPHS) {
    const side = SIDES[(g.side + state.tower.drums[g.level]) % 4];
    if (state.brokenSeals.includes(`${side}:${LEVELS[g.level]}`))
      (facing[side] ??= []).push(g.glyph);
  }
  return (state.tower.glyphFacing = facing);
}

/** Turns one drum, or all of them, to another side, and tells the tower where each ends up. */
export function turnDrums(state: EngineState, directives: Directive[], level = 'top'): void {
  const turned = LEVELS.filter((l) => level === 'all' || l === level);
  if (!turned.length) throw fault('unknown drum: ' + level);
  const rng = pcg32.deserialize(state.rng);
  const to: Record<string, string> = {};
  for (const l of turned) {
    const i = LEVELS.indexOf(l);
    state.tower.drums[i] = (state.tower.drums[i] + pcg32.nextRange(rng, 1, 3)) % 4;
    to[l] = SIDES[state.tower.drums[i]];
  }
  state.rng = pcg32.serialize(rng);
  dir(directives, 'tower.program', {
    ops: [
      level === 'all'
        ? { channel: 'rotationBundle', level, ...to }
        : { channel: 'drum.rotate', level, to: to[level] },
    ],
  });
  recomputeGlyphFacing(state);
}
