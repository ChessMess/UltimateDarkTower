/** The skulls on each building, pinned to it: whenever one can be placed there, and when it's about to fall. */
import { useCallback } from 'react';
import { useSkullPool, useSkullSides } from '@/lib/hooks';
import { SkullMeter } from './bits';
import type { Facts } from './facts';
import type { Scene } from './scene';
import { Pin } from './spatial';

export function Tags({
  f,
  scene,
  all,
  quiet,
}: {
  f: Facts;
  scene: Scene;
  all: boolean;
  quiet?: boolean;
}) {
  const kind = f.pending[0]?.kind ?? 'plain';
  const { placeSkulls } = useSkullPool(kind);
  const sides = useSkullSides(kind).map(([s]) => s);
  const place = useCallback(
    (name: string) => placeSkulls({ [name]: 1 }, kind),
    [placeSkulls, kind],
  );
  return (
    <div className="tags">
      {f.buildings.map((b) => {
        const wants =
          f.pending.length > 0 && !b.destroyed && (sides.length === 0 || sides.includes(b.kingdom));
        const near = !b.destroyed && b.skulls >= b.limit - 1;
        if ((!wants && !near && !all) || quiet) return null;
        return (
          <Pin key={b.name} scene={scene} location={b.name} kind="building" lift={0.085}>
            {wants ? (
              <button
                className={`tag wants${near ? ' near' : ''}`}
                onClick={() => place(b.name)}
                aria-label={`Place a skull at ${b.name}`}
              >
                <SkullMeter b={b} />
                <b>+</b>
              </button>
            ) : (
              <span className={`tag${near ? ' near' : ''}`}>
                <SkullMeter b={b} />
              </span>
            )}
          </Pin>
        );
      })}
    </div>
  );
}
