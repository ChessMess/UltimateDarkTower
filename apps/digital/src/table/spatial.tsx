/** The page's elements pinned to places in the 3D scene, and clicks on places with no piece. */
import { panelScale } from './phone';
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

/** Labels for several spaces at once, nudged apart where they'd lie on each other. */
export function PlaceNames({
  scene,
  names,
  toll,
  sign,
  onPick,
}: {
  scene: Scene;
  names: readonly string[];
  /** What a step there costs, if anything. */
  toll(name: string): string;
  /** What else to know before going there. */
  sign(name: string): React.ReactNode;
  onPick(name: string): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let sizes: number[] | null = null;
    let foes: DOMRect | undefined;
    const z = panelScale();
    const place = () => {
      const labels = [...(ref.current?.children ?? [])] as HTMLElement[];
      // A frame can come between their leaving the page and this stopping.
      if (labels.length !== names.length) return;
      sizes ??= labels.map((l) => l.offsetWidth);
      foes ??= document.querySelector('.threats')?.getBoundingClientRect();
      const spots = names
        .map((name, i) => {
          const to = scene.project(scene.at(name) ?? new THREE.Vector3());
          // Kept on the screen, and off the list of foes.
          const half = sizes![i] / 2 + 8;
          const left = foes && to.y < foes.bottom + 20 ? foes.right / z : 0;
          return {
            i,
            x: Math.min(Math.max(to.x / z, left + half), innerWidth / z - half),
            y: to.y / z,
          };
        })
        .sort((a, b) => a.y - b.y);
      const done: typeof spots = [];
      for (const s of spots) {
        for (const d of done)
          if (Math.abs(d.x - s.x) < (sizes[d.i] + sizes[s.i]) / 2 + 4 && Math.abs(s.y - d.y) < 37)
            s.y = d.y + 37;
        done.push(s);
        labels[s.i].style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
      }
    };
    place();
    return scene.onFrame(place);
  }, [scene, names]);
  return (
    <div ref={ref} className="names" role="group" aria-label="Move next door">
      {names.map((l, i) => (
        <button
          key={l}
          className="step"
          style={{ '--i': i } as React.CSSProperties}
          onClick={() => onPick(l)}
        >
          {l}
          {toll(l) && <small>{toll(l)}</small>}
          {sign(l)}
        </button>
      ))}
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

/** A click on bare board picks the space itself: today only the pieces answer. */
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
      let from = { x: 0, y: 0, armed: false, taken: true };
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
        };
      };
      // A press on a skull is taken by the scene and never gets this far.
      const reached = () => (from.taken = false);
      const up = (e: PointerEvent) => {
        if (
          e.button ||
          from.taken ||
          from.armed ||
          Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5 ||
          pieceAt(scene, e.clientX, e.clientY)
        )
          return;
        const location = scene.nearest(e.clientX, e.clientY);
        if (location && takeRef.current?.(location)) return;
        select(
          location
            ? { kind: 'building', id: location, location }
            : (null as unknown as TokenSelection),
        );
      };
      window.addEventListener('pointerdown', down, true);
      canvas.addEventListener('pointerdown', reached);
      canvas.addEventListener('pointerup', up);
      off = () => {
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
