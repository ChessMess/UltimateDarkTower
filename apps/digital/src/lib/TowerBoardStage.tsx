/**
 * React wrapper around UDT Board's imperative `BoardStageView` (PRD-00 FR-00.6).
 *
 * The view owns its own canvas + render loop; React just owns *where* it mounts.
 * We create it once on mount, register a ManualBoardSource (built over the stage's
 * controller) into the game store, and dispose on unmount. It is intentionally NOT
 * recreated on re-render.
 *
 * It also drives the tower side of the shared 3D scene (PRD-01): the store's
 * `TowerStateSource` is pushed into the stage's `TowerRenderView` so drum positions and
 * broken-seal glyphs are reflected in 3D. The board plugin and the tower share one scene.
 */
import { useEffect, useRef } from 'react';
import { BoardStageView } from 'ultimatedarktowerboard/stage';
import type { TowerState } from 'ultimatedarktower';
import type { Tower3DView } from 'ultimatedarktowerdisplay';
import type {
  PhysicsConfig,
  SkullPhysicsHandle,
  SkullPose,
} from 'ultimatedarktowerdisplay/physics';
import { makeTokenImageResolver } from 'ultimatedarktowerboard';
import { tokenUrls, tokenArt, skullGlb } from '@udtc/assets/tokens';
import { markerImage, markerLabel } from '@/features/board/markers';
import { boardWebp } from '@udtc/assets/board-webp';
import { towerGlb } from '@udtc/assets/models';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import { companionLink, useGameStore } from '@/state/gameStore';
import {
  specialDropped,
  specialInTower,
  type Kingdom,
  type SkullKind,
  type SpecialSkull,
} from '@/session';
import { kindOf, placeSkulls, samePoses, sideOf, syncSkulls } from './skullSync';

// Art comes from @udtc/assets, emitted by this app's own Vite build (no public/ copies).
const sharedImage = makeTokenImageResolver(tokenUrls);
const resolveTokenImage: typeof sharedImage = (ref, view) =>
  (ref.kind === 'marker' && markerImage(ref.id)) || sharedImage(ref, view);

/** How often auto-sweep checks the floor for skulls to collect. */
const AUTO_SWEEP_INTERVAL_MS = 500;
/** How long a fallen skull lies on the board before it's collected, so that you see where it fell. */
const LIE_MS = 2600;

export interface TowerBoardStageProps {
  /** Called once the stage instance exists (e.g. to drive the tower view in PRD-01). */
  onReady?: (stage: BoardStageView) => void;
  className?: string;
  /** A picture to use for a token instead of the usual one. */
  tokenImage?: typeof resolveTokenImage;
  /** Whether the layout chosen here is remembered. */
  persist?: boolean;
}

export function TowerBoardStage({
  onReady,
  className,
  tokenImage,
  persist = true,
}: TowerBoardStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<BoardStageView | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const towerSource = useGameStore.getState().towerSource;

    // Skull physics is attached lazily, keyed on whichever `Tower3DView` is
    // currently live. Pop Out / Pop In rebuilds the 3D view behind the scenes
    // (see BoardStageView's create3D/dispose3D), which detaches any
    // previously-attached scene plugin — so this re-attaches by view identity
    // on the next tower paint rather than attaching once and going stale.
    let physics: SkullPhysicsHandle | null = null;
    let physicsView: Tower3DView | null = null;
    let prevSkulls = 0;
    let prevSpecial: Partial<Record<SpecialSkull, number>> = {};
    let attaching = false;
    let disposed = false;

    /** Cumulative skulls already collected off the floor (`BoardState.meta.skullsCollected`). */
    const skullsCollected = (): number => {
      const board = useGameStore.getState().boardSource?.getState();
      return (board?.meta?.skullsCollected as number | undefined) ?? 0;
    };

    const board = () => useGameStore.getState().boardSource?.getState();
    /** The special skulls dropped since last asked, by kind. */
    const newSpecial = (): SpecialSkull[] => {
      const now = board();
      const next = now ? specialDropped(now) : {};
      const kinds = (Object.keys(next) as SpecialSkull[]).flatMap((kind) =>
        Array<SpecialSkull>(Math.max(0, next[kind]! - (prevSpecial[kind] ?? 0))).fill(kind),
      );
      prevSpecial = next;
      return kinds;
    };

    /** Fill a fresh scene, or one whose game was just replaced, with the game's skulls. */
    const fillTower = (handle: SkullPhysicsHandle): void => {
      // Spawn only what's still uncollected, but keep the counter on raw drops so a later
      // paint tick's diff never sees `next < prev` and clears.
      prevSkulls = towerSource.getSkullDropCount();
      const { skullPoses } = useGameStore.getState();
      newSpecial();
      const now = board();
      const count = Math.max(0, prevSkulls - skullsCollected());
      placeSkulls(handle, skullPoses, count, now ? specialInTower(now) : []);
      useGameStore.setState({ skullsPlaced: true });
    };

    /** The side each skull came out on: its kingdom is where it goes, even if it rolls on to another. */
    const cameOut = new Map<number, Kingdom>();

    /** Take skulls off the board floor and into the pending pool. */
    const collect = (ids: number[]): void => {
      const taken = physics?.getSkullPoses().filter((p) => ids.includes(p.id)) ?? [];
      const from: Partial<Record<SkullKind, Kingdom[]>> = {};
      for (const p of taken) (from[kindOf(p)] ??= []).push(cameOut.get(p.id) ?? sideOf(p.position));
      const removed = physics?.removeSkulls(ids) ?? 0;
      if (removed === 0) return;
      const s = useGameStore.getState();
      useGameStore.setState({ skullPoses: s.skullPoses.filter((p) => !ids.includes(p.id)) });
      s.collectSkulls(removed, from);
    };

    const physicsConfig: PhysicsConfig = {
      skull: {
        modelUrl: skullGlb,
        colliderShape: 'hull',
        onSkullClick: (id, zone) => {
          const s = useGameStore.getState();
          if (s.collectMode !== 'click' || zone !== 'onBoard') return false;
          collect([id]);
          return true;
        },
      },
    };

    const ensurePhysics = async (): Promise<void> => {
      const view = stageRef.current?.tower3D?.view3D ?? null;
      if (!view) {
        physics?.dispose();
        physics = null;
        physicsView = null;
        stage.setSkullPhysicsHandle(null);
        return;
      }
      if (view === physicsView || attaching) return;
      attaching = true;
      try {
        // Dynamic: a static import would pull Display + the physics module into
        // the main bundle and defeat the lazy 3D chunk BoardStageView exists to
        // preserve. (Rapier itself is dynamic-imported inside PhysicsManager
        // .init() either way.)
        const { attachSkullPhysics } = await import('ultimatedarktowerdisplay/physics');
        // Unmounted mid-await: `stageRef` is the next mount's stage, which gets its own physics.
        if (disposed) return;
        const live = stageRef.current?.tower3D?.view3D ?? null; // may have changed mid-await
        if (!live) return;
        physics?.dispose();
        physics = attachSkullPhysics(live, physicsConfig);
        physicsView = live;
        stage.setSkullPhysicsHandle(physics);
        fillTower(physics);
      } finally {
        attaching = false;
      }
    };

    // ponytail: 500ms poll — no frame hook is exposed to hosts; switch to one if it feels laggy.
    let lastPoses: SkullPose[] = [];
    /** When each skull on the board landed: 0 for one that lay there already, in a game just opened. */
    let landed = new Map<number, number>();
    const sweepInterval = setInterval(() => {
      if (!physics) return;
      const out = [...physics.getSkullIds('inTransit'), ...physics.getSkullIds('onBoard')];
      for (const { id, position } of physics.getSkullPoses())
        // One falling in from the top is outside too, until it's in the tower.
        if (!out.includes(id)) cameOut.delete(id);
        else if (!cameOut.has(id)) cameOut.set(id, sideOf(position));
      const now = performance.now();
      const lying = physics.getSkullIds('onBoard');
      const fell = lying.filter((id) => !landed.has(id) && lastPoses.some((p) => p.id === id));
      landed = new Map(lying.map((id) => [id, landed.get(id) ?? (fell.includes(id) ? now : 0)]));
      if (fell.length)
        useGameStore.setState({ skullsFell: fell.flatMap((id) => cameOut.get(id) ?? []) });
      // All together, once the last has lain there long enough.
      if (
        useGameStore.getState().collectMode === 'auto' &&
        [...landed.values()].every((at) => now - at >= LIE_MS)
      )
        collect(lying);
      // Remember where the skulls lie once two looks agree, so the game saves them at rest.
      const poses = physics.getSkullPoses();
      const settled = samePoses(poses, lastPoses);
      lastPoses = poses;
      if (settled && !samePoses(poses, useGameStore.getState().skullPoses))
        useGameStore.setState({ skullPoses: poses });
    }, AUTO_SWEEP_INTERVAL_MS);

    const stage = new BoardStageView({
      container,
      // `tokenArt` carries the skull's 3D model, which `resolveTokenImage` does not cover.
      resolveTokenImage: (ref, view) => tokenImage?.(ref, view) ?? resolveTokenImage(ref, view),
      tokenLabel: (ref) => (ref.kind === 'marker' ? markerLabel(ref.id) : null),
      tokenArt,
      boardImageUrl: boardWebp,
      modelUrl: towerGlb,
      editingUI: false,
      persist,
      shakeButtons: true,
      // The 3D tower loads lazily; once it's on, paint the current state into it.
      onTowerToggle: (enabled) => {
        if (enabled) {
          const view = stageRef.current?.tower3D;
          view?.applyState(towerSource.getState(), true);
          view?.applySeals(towerSource.getBrokenSeals());
        }
        companionLink?.paint(stageRef.current?.tower3D ?? null);
        void ensurePhysics();
      },
    });
    stageRef.current = stage;

    /** Push the current tower state + broken seals into the 3D tower (if it's mounted). */
    const paintTower = (state: TowerState) => {
      const view = stage.tower3D; // TowerRenderView | null (null until the lazy 3D loads)
      if (!view) return;
      view.applyState(state);
      view.applySeals(towerSource.getBrokenSeals());
      companionLink?.paint(view);

      void ensurePhysics(); // no-op once bound to this view; self-heals after a pop-out
      if (physics && physicsView === view.view3D) {
        if (useGameStore.getState().skullsPlaced) {
          const next = towerSource.getSkullDropCount();
          prevSkulls = syncSkulls(physics, prevSkulls, next, newSpecial());
        } else fillTower(physics);
      }
    };

    const boardSource = new ManualBoardSource(stage.controller);
    useGameStore.getState().registerBoard(boardSource, stage.selection, stage.locationPick);

    // Reflect every tower mutation (skull drop, seal break/restore, load) in 3D.
    const towerUnsub = towerSource.subscribe(paintTower);

    onReady?.(stage);

    return () => {
      disposed = true;
      clearInterval(sweepInterval);
      towerUnsub();
      useGameStore.getState().unregisterBoard();
      physics?.dispose();
      stage.dispose();
      stageRef.current = null;
    };
    // Mount once; intentionally no deps on onReady to avoid recreating the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className={className} />;
}
