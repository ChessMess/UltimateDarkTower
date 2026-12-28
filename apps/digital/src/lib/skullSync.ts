import type { SkullPhysicsHandle, SkullPose } from 'ultimatedarktowerdisplay/physics';
import type { Kingdom, SkullKind, SpecialSkull } from '@/session';

/** Skulls in the tower are known by their colour, which saves keep: never change one. */
const COLORS: Record<SpecialSkull, number> = {
  doom: 0x15151a,
  blight: 0x7fb800,
  omen: 0x8b1fb0,
  fire: 0xc81414,
  frost: 0x4fc3d9,
};
const KIND = new Map(Object.entries(COLORS).map(([kind, c]) => [c, kind as SpecialSkull]));
export const kindOf = (p: SkullPose): SkullKind =>
  (p.color !== undefined && KIND.get(p.color)) || 'plain';
const drop = (handle: Pick<SkullPhysicsHandle, 'dropSkull'>, kind?: SpecialSkull): void =>
  void (kind ? handle.dropSkull({ color: COLORS[kind] }) : handle.dropSkull());

/**
 * Reconcile the 3D scene's skulls to `next` drops. Returns the new "previous"
 * count. A decrease (new game / session reset) clears and replays from zero.
 * `next === 0` always forces a clear, even if `prev` already reads 0 — a real
 * game never un-drops a skull, so a reset to zero is an unambiguous "the floor
 * is empty" signal regardless of whether `prev`'s bookkeeping drifted (e.g.
 * across a pop-out/pop-in re-attach). Cheap even when the world's already
 * empty: `clearSkulls()` on an empty world is a no-op.
 */
export function syncSkulls(
  handle: Pick<SkullPhysicsHandle, 'dropSkull' | 'clearSkulls'>,
  prev: number,
  next: number,
  /** The kinds of the new ones that aren't regular skulls. */
  special: readonly SpecialSkull[] = [],
): number {
  if (next === 0 || next < prev) {
    handle.clearSkulls();
    prev = 0;
  }
  for (let i = prev; i < next; i++) drop(handle, special[i - prev]);
  return next;
}

/**
 * Puts `count` skulls in a fresh or reloaded tower: the ones whose resting places are known go back
 * there, and the rest drop in from the top. `special`: the kinds of those of the `count` that aren't regular skulls.
 */
export function placeSkulls(
  handle: Pick<SkullPhysicsHandle, 'dropSkull' | 'restoreSkulls'>,
  poses: readonly SkullPose[],
  count: number,
  special: readonly SpecialSkull[] = [],
): void {
  const known = poses.slice(0, count);
  const missing = [...special];
  for (const p of known) {
    const at = missing.findIndex((kind) => kind === kindOf(p));
    if (at >= 0) missing.splice(at, 1);
  }
  handle.restoreSkulls(known);
  for (let i = known.length; i < count; i++) drop(handle, missing[i - known.length]);
}

/** The side of the tower a skull is on: north is +z and east −x, as the 3D tower stands on the board. */
export function sideOf([x, , z]: SkullPose['position']): Kingdom {
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? 'west' : 'east';
  return z > 0 ? 'north' : 'south';
}

/** How far, in model radii, a skull at rest may tremble between two looks: a twelfth of its own radius. */
const TREMBLE = 0.002;

/** Whether two looks at the skulls show the same ones in the same places. */
export function samePoses(a: readonly SkullPose[], b: readonly SkullPose[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (p, i) =>
        p.id === b[i].id && p.position.every((n, k) => Math.abs(n - b[i].position[k]) < TREMBLE),
    )
  );
}
