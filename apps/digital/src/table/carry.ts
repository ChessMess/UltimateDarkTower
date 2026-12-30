/** Pick a piece up off the board and put it down somewhere else. */
import { useEffect } from 'react';
import * as THREE from 'three';
import { useGameStore } from '@/state/gameStore';
import type { Scene } from './scene';
import { pieceAt } from './spatial';

export interface Carried {
  id: string;
  kind: string;
  from: string;
  over: string | null;
  x: number;
  y: number;
}

export function useCarry(
  scene: Scene | null,
  on: { carry(c: Carried | null): void; drop(c: Carried): void },
) {
  useEffect(() => {
    if (!scene) return;
    let off = () => {};
    let gone = false;
    scene.whenReady(() => {
      if (gone) return;
      const canvas = scene.ctx.renderer.domElement;
      let node: THREE.Object3D | null = null;
      let start = { x: 0, y: 0 };
      let held: Carried | null = null;
      let spot: THREE.Vector3 | null = null;
      let looked = 0;
      let finger = -1;
      // Any change to the board makes every piece anew, so the one in hand is looked up each time.
      const live = () => {
        const s = node?.userData.selection as { kind: string; id: string } | undefined;
        if (s)
          node =
            scene
              .pieces()
              .find(
                (n) => n.userData.selection.kind === s.kind && n.userData.selection.id === s.id,
              ) ?? null;
        return node;
      };
      const lift = scene.disc.radius * 0.09;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const ray = new THREE.Raycaster();
      const movableAt = (e: PointerEvent) => {
        const hit = pieceAt(scene, e.clientX, e.clientY);
        return hit && ['hero', 'foe', 'adversary'].includes(hit.userData.selection.kind)
          ? hit
          : null;
      };
      const down = (e: PointerEvent) => {
        // The scene swallows presses on a piece, so this listens before it does.
        if (
          node ||
          e.target !== canvas ||
          e.button ||
          useGameStore.getState().boardLocationPick?.isArmed()
        )
          return;
        const hit = movableAt(e);
        if (!hit) return;
        node = hit;
        finger = e.pointerId;
        // The view holds still under a piece in hand.
        scene.halt();
        start = { x: e.clientX, y: e.clientY };
      };
      const move = (e: PointerEvent) => {
        if (node && e.pointerId !== finger) return;
        if (held && !live()) return end(false);
        if (!node) {
          if (e.buttons || e.target !== canvas || e.timeStamp - looked < 60) return;
          looked = e.timeStamp;
          canvas.style.cursor = movableAt(e) ? 'grab' : '';
          return;
        }
        if (!held && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
        const s = node.userData.selection as { kind: string; id: string; location: string };
        held = {
          id: s.id,
          kind: s.kind,
          from: s.location,
          over: held ? held.over : s.location,
          x: e.clientX,
          y: e.clientY,
        };
        scene.controls.enabled = false;
        canvas.style.cursor = 'grabbing';
        const box = canvas.getBoundingClientRect();
        ray.setFromCamera(
          new THREE.Vector2(
            ((e.clientX - box.x) / box.width) * 2 - 1,
            1 - ((e.clientY - box.y) / box.height) * 2,
          ),
          scene.ctx.camera,
        );
        const y = ((node.userData.rest as THREE.Vector3) ?? node.position).y + lift;
        plane.constant = -y;
        const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
        if (p && Math.hypot(p.x, p.z) < scene.disc.radius * 1.2) spot = p;
        on.carry(held);
      };
      const end = (dropped: boolean) => {
        const [was, piece] = [held, held && live()];
        node = null;
        held = null;
        spot = null;
        if (!was) return;
        was.over = scene.nearest(was.x, was.y);
        scene.controls.enabled = true;
        canvas.style.cursor = '';
        if (piece && dropped && was.over && was.over !== was.from) {
          scene.letGo(piece);
          on.drop(was);
        } else if (piece) scene.back(piece);
        on.carry(null);
      };
      const up = (e: PointerEvent) => e.pointerId === finger && end(true);
      // The system took the touch away: nobody let go, so the piece goes back.
      const cancel = (e: PointerEvent) => e.pointerId === finger && end(false);
      const still = scene.onFrame(() => {
        if (!held) return;
        if (spot) live()?.position.copy(spot);
        // Looking for the tower in the way takes about 13 ms, too long for every move.
        const now = performance.now();
        if (now - looked < 60) return;
        looked = now;
        const over = scene.nearest(held.x, held.y);
        if (over !== held.over) on.carry((held = { ...held, over }));
      });
      window.addEventListener('pointerdown', down, true);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      off = () => {
        still();
        window.removeEventListener('pointerdown', down, true);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
      };
    });
    return () => {
      gone = true;
      off();
    };
    // `on` is made once by the caller.
  }, [scene, on]);
}
