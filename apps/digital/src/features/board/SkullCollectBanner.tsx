/**
 * Surfaces the pending-skull pool (skulls collected off the tower floor, awaiting placement
 * on a building) and offers both assign paths: click-to-place one at a time on the board, or
 * open the bulk assign dialog. Self-gates — renders nothing while the pool is empty.
 */
import { useState } from 'react';
import { usePickOnBoard, useSkullPool, useSkullSides } from '@/lib/hooks';
import { SkullAssignDialog } from './SkullAssignDialog';

export function SkullCollectBanner() {
  const { pending, doomPending } = useSkullPool();
  return (
    <>
      {pending > 0 && <Pool pending={pending} />}
      {doomPending > 0 && <Pool pending={doomPending} doom />}
    </>
  );
}

function Pool({ pending, doom = false }: { pending: number; doom?: boolean }) {
  const { placeSkulls } = useSkullPool();
  const [dialogOpen, setDialogOpen] = useState(false);
  // Stays armed until the pool is empty, so one click on the button covers them all.
  const pick = usePickOnBoard((location) => {
    placeSkulls({ [location]: 1 }, doom);
    return pending > 1;
  });
  const sides = useSkullSides(doom);
  const kind = doom ? 'doom skull' : 'skull';

  return (
    <section className="panel">
      <h2>{doom ? 'Doom skulls' : 'Skulls'} to place</h2>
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
            {pending === 1 ? `1 ${kind} to place` : `${pending} ${kind}s to place`}
          </p>
          <div className="board-place-actions">
            <button
              disabled={!pick.ready}
              onClick={() =>
                pick.arm({ kind: 'building', label: `${kind} (building)`, targets: 'buildings' })
              }
            >
              Place on board
            </button>
            {!doom && <button onClick={() => setDialogOpen(true)}>Place all…</button>}
          </div>
        </>
      )}
      {dialogOpen && <SkullAssignDialog onClose={() => setDialogOpen(false)} />}
    </section>
  );
}
