/**
 * Surfaces the pending-skull pool (skulls collected off the tower floor, awaiting placement
 * on a building) and offers both assign paths: click-to-place one at a time on the board, or
 * open the bulk assign dialog. Self-gates — renders nothing while the pool is empty.
 */
import { useState } from 'react';
import { usePickOnBoard, useSkullPool, useSkullSides } from '@/lib/hooks';
import { POWER_SKULLS, type SkullKind } from '@/session';
import { SkullAssignDialog } from './SkullAssignDialog';

const KINDS: SkullKind[] = ['plain', ...POWER_SKULLS, 'doom'];

export function SkullCollectBanner() {
  return KINDS.map((kind) => <Pool key={kind} kind={kind} />);
}

function Pool({ kind }: { kind: SkullKind }) {
  const { pending, placeSkulls } = useSkullPool(kind);
  const [dialogOpen, setDialogOpen] = useState(false);
  // Stays armed until the pool is empty, so one click on the button covers them all.
  const pick = usePickOnBoard((location) => {
    placeSkulls({ [location]: 1 }, kind);
    return pending > 1;
  });
  const sides = useSkullSides(kind);
  if (pending <= 0) return null;
  const name = kind === 'plain' ? 'skull' : `${kind} skull`;

  return (
    <section className="panel">
      <h2>{name[0].toUpperCase() + name.slice(1)}s to place</h2>
      {sides.length > 0 && (
        <p>
          Came out in the{' '}
          <strong>{sides.map(([side, n]) => (n > 1 ? `${side} (${n})` : side)).join(', ')}</strong>.
          Place each in its own kingdom.
        </p>
      )}
      {pick.armed ? (
        <>
          <p className="muted">Click a building — {pending} left to place</p>
          <button className="board-arm-cancel" onClick={pick.cancel}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <p className="muted">
            {pending === 1 ? `1 ${name} to place` : `${pending} ${name}s to place`}
          </p>
          <div className="board-place-actions">
            <button
              disabled={!pick.ready}
              onClick={() =>
                pick.arm({ kind: 'building', label: `${name} (building)`, targets: 'buildings' })
              }
            >
              Place on board
            </button>
            {kind === 'plain' && <button onClick={() => setDialogOpen(true)}>Place all…</button>}
          </div>
        </>
      )}
      {dialogOpen && <SkullAssignDialog onClose={() => setDialogOpen(false)} />}
    </section>
  );
}
