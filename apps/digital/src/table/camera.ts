/** Where the view goes: to a space, along a tour of what just happened, or back to your seat. */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { KINGDOM_AZ, type Scene, type Shot } from './scene';
import type { World } from './world';

/** How long the view rests at each stop of a tour. */
export const STOP_MS = 1700;
/** Your seat. With `CARDS`, the near edge of the board stays clear of the hero cards. */
export const HOME = { far: 2.4, el: 0.6 };
/** The foot of the screen, which the hero cards take. */
export const CARDS = 190;

export function useCamera(scene: Scene | null, world: World | null, still: boolean) {
  const tour = useRef<number[]>([]);
  /** Whether the last thing touched cut a tour short, which would have ended there. */
  const cutShort = useRef(false);
  /** Your view before the tour, and where it ends. */
  const rest = useRef<Shot | null>(null);
  /** The market holds the view while it's open. */
  const parked = useRef(false);
  const park = useCallback((on: boolean) => {
    parked.current = on;
  }, []);

  const home = useCallback(
    (kingdom?: string, seconds = 1.6) =>
      !parked.current &&
      scene &&
      world &&
      void scene.fly(
        { ...scene.home(kingdom ? KINGDOM_AZ[kingdom] : undefined), ...HOME },
        seconds,
      ),
    [scene, world],
  );
  const stopTour = useCallback(() => {
    cutShort.current = tour.current.length > 0;
    tour.current.splice(0).forEach(clearTimeout);
  }, []);
  /** The view to come back to: where the camera is going, or the one before a tour, even one cut short. */
  const seat = useCallback(
    () =>
      cutShort.current || tour.current.length
        ? (rest.current ?? { ...scene!.home(), ...HOME })
        : (scene!.heading ?? scene!.shot()),
    [scene],
  );
  /** Back to this view after a while, unless something else takes it first. */
  const settle = useCallback(
    (ms: number, to: Shot) => {
      rest.current = to;
      tour.current.push(
        window.setTimeout(() => {
          tour.current = [];
          cutShort.current = false;
          if (!parked.current) void scene?.fly(to, 1.6);
        }, ms),
      );
    },
    [scene],
  );
  // From one thing worth seeing to the next, then back to the view you had.
  const visit = useCallback(
    (stops: Shot[]) => {
      if (!scene || still || parked.current) return;
      const back = seat();
      stopTour();
      stops.forEach((shot, i) =>
        tour.current.push(window.setTimeout(() => void scene.fly(shot, 1.1), i * STOP_MS)),
      );
      settle(stops.length * STOP_MS + 900, back);
    },
    [scene, still, seat, settle, stopTour],
  );
  const look = useCallback(
    (location?: string, far = 1.18, el = 0.46) => {
      const shot = location && world && scene?.close(location, far);
      if (!shot || parked.current) return;
      stopTour();
      void scene!.fly({ ...shot, el }, 1.5);
    },
    [scene, world, stopTour],
  );
  /** Your view before the map. */
  const before = useRef<Shot | null>(null);
  /** Straight down, as a map; from there, back to the view you had. */
  const map = useCallback(() => {
    if (!scene || !world) return;
    const over = scene.map();
    const now = seat();
    stopTour();
    if (now.el > over.el - 0.1) {
      void scene.fly(before.current ?? { ...scene.home(), ...HOME }, 1.4);
      before.current = null;
    } else {
      before.current = now;
      void scene.fly(over, 1.4);
    }
  }, [scene, world, seat, stopTour]);

  // Touching anything ends the tour: the view is yours.
  useEffect(() => {
    window.addEventListener('pointerdown', stopTour, true);
    window.addEventListener('wheel', stopTour, { capture: true, passive: true });
    // What was cut short is over by the next key: where you are now is your view.
    const over = () => (cutShort.current = false);
    window.addEventListener('keydown', over, true);
    return () => {
      stopTour();
      window.removeEventListener('pointerdown', stopTour, true);
      window.removeEventListener('wheel', stopTour, true);
      window.removeEventListener('keydown', over, true);
    };
  }, [stopTour]);

  // Left alone, the table turns slowly.
  useEffect(() => {
    if (!scene || !world || still) return;
    let idle = 0;
    const wake = () => (idle = 0);
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((n) => window.addEventListener(n, wake, { passive: true }));
    const off = scene.onFrame((dt) => {
      idle += dt;
      if (idle < 25 || document.querySelector('dialog[open], .codex, .market')) return;
      const s = scene.shot();
      scene.cut({ ...s, az: s.az + dt * 0.025 * Math.min(1, (idle - 25) / 4) });
    });
    return () => {
      off();
      events.forEach((n) => window.removeEventListener(n, wake));
    };
  }, [scene, world, still]);

  return useMemo(
    () => ({ park, home, stopTour, settle, visit, look, map, seat }),
    [park, home, stopTour, settle, visit, look, map, seat],
  );
}
export type Camera = ReturnType<typeof useCamera>;
