import type { SkullPhysicsHandle, SkullPose } from 'ultimatedarktowerdisplay/physics';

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
): number {
  if (next === 0 || next < prev) {
    handle.clearSkulls();
    prev = 0;
  }
  for (let i = prev; i < next; i++) handle.dropSkull();
  return next;
}

/**
 * Puts `count` skulls in a fresh or reloaded tower: the ones whose resting places are known go back
 * there, and the rest drop in from the top.
 */
export function placeSkulls(
  handle: Pick<SkullPhysicsHandle, 'dropSkull' | 'restoreSkulls'>,
  poses: readonly SkullPose[],
  count: number,
): void {
  const known = poses.slice(0, count);
  handle.restoreSkulls(known);
  for (let i = known.length; i < count; i++) handle.dropSkull();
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
