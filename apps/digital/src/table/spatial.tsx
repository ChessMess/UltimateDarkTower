/** The page's elements pinned to places in the 3D scene, and clicks on places with no piece. */
import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { TokenSelection } from 'ultimatedarktowerboard';
import { useBoardSelection, useSelectOnBoard } from '@/lib/hooks';
import { useGameStore } from '@/state/gameStore';
import type { Scene } from './scene';

/** Follows a space on screen. Children lay themselves out around a point at 0,0. */
export function Pin({
  scene,
  location,
  lift = 0,
  kind,
  className = '',
  children,
}: {
  scene: Scene;
  location: string;
  lift?: number;
  kind?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let p: THREE.Vector3 | null = null;
    const place = () => {
      const el = ref.current;
      p ??= scene.at(location, kind);
      if (!el || !p) return;
      const top = p.clone();
      top.y += lift * scene.disc.radius;
      const { x, y, behind } = scene.project(top);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      el.style.visibility = behind || scene.behindTower(top) ? 'hidden' : '';
    };
    place();
    return scene.onFrame(place);
  }, [scene, location, lift, kind]);
  return (
    <div ref={ref} className={`pin ${className}`}>
      {children}
    </div>
  );
}

function rayAt(scene: Scene, x: number, y: number) {
  const box = scene.ctx.renderer.domElement.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(
    new THREE.Vector2(((x - box.x) / box.width) * 2 - 1, 1 - ((y - box.y) / box.height) * 2),
    scene.ctx.camera,
  );
  return { ray, hit: ray.intersectObjects(scene.pieces(), true)[0] };
}
const hiddenAt = (scene: Scene, x: number, y: number) => {
  const { ray, hit } = rayAt(scene, x, y);
  return !!hit && scene.towerBefore(ray, hit.distance);
};
/** Which piece is under the pointer. */
export function pieceAt(scene: Scene, x: number, y: number): THREE.Object3D | null {
  const { ray, hit } = rayAt(scene, x, y);
  if (!hit || scene.towerBefore(ray, hit.distance)) return null;
  let o: THREE.Object3D | null = hit.object;
  while (o && !o.userData.selection) o = o.parent;
  return o;
}

/** A click on bare board picks the space itself: the pieces answer for themselves. Clicking what's picked lets it go. */
export function useSpaceClicks(scene: Scene | null, take?: (location: string) => boolean) {
  const takeRef = useRef(take);
  useEffect(() => {
    takeRef.current = take;
  });
  const select = useSelectOnBoard();
  useEffect(() => {
    if (!scene) return;
    let off = () => {};
    scene.whenReady(() => {
      const canvas = scene.ctx.renderer.domElement;
      const key = (s?: TokenSelection | null) => (s ? `${s.kind}|${s.id}` : '');
      let from = { x: 0, y: 0, armed: false, taken: true, was: '', hit: '', take: takeRef.current };
      const picks = useGameStore.getState().boardSelection;
      // The stage picks a piece as it's pressed, before anything here can look.
      const unwatch = picks?.subscribe((s) => (from.hit = key(s)));
      const down = (e: PointerEvent) => {
        // The stage's own picker sees through the tower: hide what's behind it for this one press.
        if (e.target === canvas && hiddenAt(scene, e.clientX, e.clientY)) {
          const parts: THREE.Object3D[] = [];
          for (const piece of scene.pieces()) piece.traverse((o) => parts.push(o));
          for (const o of parts) o.raycast = () => {};
          setTimeout(() => parts.forEach((o) => Reflect.deleteProperty(o, 'raycast')));
        }
        from = {
          x: e.clientX,
          y: e.clientY,
          armed: !!useGameStore.getState().boardLocationPick?.isArmed(),
          taken: true,
          // While a newcomer's card is up, what it picked doesn't show yet.
          was: useGameStore.getState().arrival ? '' : key(picks?.get()),
          hit: '',
          take: takeRef.current,
        };
      };
      // A press on a skull is taken by the scene and never gets this far.
      const reached = () => (from.taken = false);
      const up = (e: PointerEvent) => {
        if (e.button || from.armed || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5)
          return;
        const none = null as unknown as TokenSelection;
        if (from.taken) {
          const [kind, id] = from.hit.split('|');
          // A building fills most of its space, so it stands for it.
          if (kind === 'building' && from.take?.(id)) return;
          if (from.hit && from.hit === from.was) select(none);
          return;
        }
        if (pieceAt(scene, e.clientX, e.clientY)) return;
        const location = scene.nearest(e.clientX, e.clientY);
        if (location && takeRef.current?.(location)) return;
        select(
          location && from.was !== `building|${location}`
            ? { kind: 'building', id: location, location }
            : none,
        );
      };
      window.addEventListener('pointerdown', down, true);
      canvas.addEventListener('pointerdown', reached);
      canvas.addEventListener('pointerup', up);
      off = () => {
        unwatch?.();
        window.removeEventListener('pointerdown', down, true);
        canvas.removeEventListener('pointerdown', reached);
        canvas.removeEventListener('pointerup', up);
      };
    });
    return () => off();
  }, [scene, select]);
}
export const usePicked = () => {
  const select = useSelectOnBoard();
  return [useBoardSelection(), () => select(null as unknown as TokenSelection)] as const;
};
