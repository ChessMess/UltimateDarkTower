/** The skull: hold it until the tower takes it. Around it, the four sides of the table. */
import { Fragment, useEffect, useRef, useState } from 'react';
import { buildingAt } from 'ultimatedarktowerboard';
import { buildingLocations, KINGDOMS } from '@/features/board/boardData';
import { SupplyWarning } from '@/features/tower/TowerPanel';
import { useSkullSides, useTowerActions } from '@/lib/hooks';
import { skullName, type SkullKind } from '@/session';
import { companionLink, useGameStore } from '@/state/gameStore';
import { isWaiting, skullRefused, type Facts } from './facts';
import type { Scene, Shot } from './scene';
import { play } from './sound';
import type { World } from './world';

const HOLD_MS = 800;

/** Skulls waiting for a building, and the kingdom each came out in. */
function Fell({ kind, n }: { kind: SkullKind; n: number }) {
  const sides = useSkullSides(kind).map(([side, k]) => (n > 1 && k < n ? `${side} ${k}` : side));
  return (
    <>
      <strong>
        {n} {skullName(kind)}
        {n > 1 ? 's' : ''}
      </strong>{' '}
      {sides.length > 0 && `(${sides.join(', ')}) `}
    </>
  );
}

/** Fallen skulls with nowhere to go, as every building on their side is destroyed. */
function Homeless({ kind, f }: { kind: SkullKind; f: Facts }) {
  const returnSkull = useGameStore((s) => s.returnSkull);
  return useSkullSides(kind)
    .filter(([side]) =>
      buildingLocations(f.board)
        .filter((l) => l.kingdom === side)
        .every((l) => buildingAt(f.board!, l.name).destroyed),
    )
    .map(([side]) => (
      <p className="fell" key={side}>
        No building stands in the {side}. Whoever would place the {skullName(kind)} there gains a
        corruption.
        <button onClick={() => returnSkull(kind, side)}>Put it back</button>
      </p>
    ));
}

export function Seal({
  f,
  scene,
  world,
  onHome,
  onSettle,
  seat,
  onAssign,
}: {
  f: Facts;
  scene: Scene | null;
  world: World | null;
  onHome(k?: string): void;
  /** Go back to this view in a while. */
  onSettle(to: Shot): void;
  /** The view to come back to. */
  seat(): Shot;
  onAssign(): void;
}) {
  const { dropSkull, dropExtraSkull, dropDoomSkull } = useTowerActions();
  const battling = useGameStore((s) => s.battling);
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  const compass = useRef<HTMLDivElement>(null);
  /** Your view before the hold. */
  const before = useRef<Shot | null>(null);
  const goBack = () => {
    if (scene && before.current) void scene.fly(before.current, 0.7);
  };
  useEffect(
    () =>
      scene?.onFrame(() => compass.current?.style.setProperty('--turn', `${scene.shot().az}rad`)),
    [scene],
  );

  const release = () => {
    setHolding(false);
    world?.hush(false);
    // The app may have stopped taking skulls while this was held.
    if (isWaiting()) {
      skullRefused();
      return goBack();
    }
    if (battling) dropExtraSkull();
    else dropSkull();
    world?.shock({ x: 0, z: 0 }, 1.05, true);
    world?.flash(1);
    play('drop', 0.8);
    navigator.vibrate?.(60);
    if (before.current) onSettle(before.current);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Then the count is back: how many are left matters more.
  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(false), 2500);
    return () => clearTimeout(t);
  }, [hint]);
  const start = () => {
    if (f.waiting || holding) return;
    setHint(false);
    setHolding(true);
    play('hold', 0.35);
    world?.hush(true);
    if (scene) {
      before.current = seat();
      const s = scene.home();
      s.target.y += scene.disc.radius * 0.44;
      void scene.fly({ ...s, far: 0.82, el: 0.66 }, HOLD_MS / 1000 + 0.25, 'power2.inOut');
    }
    timer.current = window.setTimeout(release, HOLD_MS);
  };
  const stop = () => {
    if (!holding) return;
    clearTimeout(timer.current);
    setHolding(false);
    world?.hush(false);
    setHint(true);
    goBack();
  };
  const ended = useGameStore((s) => s.ended);
  const few = !ended && f.left !== null && f.left <= 2;
  return (
    <div className={`seal${holding ? ' is-holding' : ''}`}>
      {!ended && (
        <div className="notes">
          <SupplyWarning left={f.left} />
          {f.pending.length > 0 && (
            <p className="fell">
              {f.pending.map((p, i) => (
                <Fragment key={p.kind}>
                  {i > 0 && 'and '}
                  <Fell {...p} />
                </Fragment>
              ))}
              to place. Click a building’s <b>+</b>
              {f.pending.some((p) => p.kind === 'plain') && (
                <button onClick={onAssign}>Place all…</button>
              )}
            </p>
          )}
          {f.pending.map((p) => (
            <Homeless key={p.kind} kind={p.kind} f={f} />
          ))}
          {battling && !f.waiting && (
            <p className="fell">Skulls you drop now are for the battle. Your turn goes on.</p>
          )}
          {/* An event asks for these, and the app takes no other skull meanwhile. */}
          {f.waiting && companionLink && f.left !== 0 && f.session.playerBoards.length > 0 && (
            <button className="extra" onClick={dropExtraSkull}>
              Drop a skull for this event
            </button>
          )}
          {f.waiting && f.session.config.expansions?.includes('covenant') && (
            <button className="extra" onClick={dropDoomSkull}>
              Drop a doom skull
            </button>
          )}
        </div>
      )}
      <div className="compass" ref={compass}>
        {KINGDOMS.map((k) => (
          <button
            key={k}
            className={`k-${k}`}
            onClick={() => onHome(k)}
            aria-label={`Sit at the ${k}`}
            title={`Sit at the ${k}`}
          >
            {k[0].toUpperCase()}
          </button>
        ))}
      </div>
      <button
        className="skull"
        disabled={f.waiting || !!ended}
        aria-label={
          ended
            ? 'The game is over'
            : f.waiting
              ? 'Your app isn’t taking a skull now'
              : 'Drop a skull'
        }
        onPointerDown={(e) => {
          if (e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        // A key held down repeats its click, and each would drop another.
        onKeyDown={(e) => e.repeat && e.preventDefault()}
        // A keyboard or a screen reader presses once.
        onClick={(e) => {
          if (e.detail !== 0 || holding) return;
          before.current = scene && seat();
          release();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 7c-13 0-21 9-21 20 0 7 3 11 6 14 2 2 2 4 2 7 0 2 1 3 3 3h20c2 0 3-1 3-3 0-3 0-5 2-7 3-3 6-7 6-14C53 16 45 7 32 7Z" />
          <path
            className="hole"
            d="M17 28c0-4 4-6 8-5 3 1 5 4 4 8-1 3-4 4-7 4-4 0-5-3-5-7ZM47 28c0-4-4-6-8-5-3 1-5 4-4 8 1 3 4 4 7 4 4 0 5-3 5-7ZM32 35l3 6h-6ZM26 45v7M32 46v7M38 45v7"
          />
        </svg>
      </button>
      <p className={`skulls-left${few ? ' is-near' : ''}`} role="status">
        {ended
          ? 'The game is over'
          : f.waiting
            ? 'Look at your app first'
            : hint
              ? 'Hold it down'
              : `${f.left ?? 0} skull${f.left === 1 ? '' : 's'} left`}
      </p>
    </div>
  );
}
