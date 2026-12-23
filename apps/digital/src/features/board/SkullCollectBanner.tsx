/**
 * Surfaces the pending-skull pool (skulls collected off the tower floor, awaiting placement
 * on a building) and offers both assign paths: click-to-place one at a time on the board, or
 * open the bulk assign dialog. Self-gates — renders nothing while the pool is empty.
 */
import { useState } from 'react';
import { usePickOnBoard, useSkullPool } from '@/lib/hooks';
import { SkullAssignDialog } from './SkullAssignDialog';

export function SkullCollectBanner() {
  const { pending, placeSkulls } = useSkullPool();
  const [dialogOpen, setDialogOpen] = useState(false);
  // Stays armed until the pool is empty, so one click on the button covers them all.
  const pick = usePickOnBoard((location) => {
    placeSkulls({ [location]: 1 });
    return pending > 1;
  });

  if (pending <= 0) return null;

  return (
    <section className="panel">
      <h2>Skulls to place</h2>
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
            {pending === 1 ? '1 skull to place' : `${pending} skulls to place`}
          </p>
          <div className="board-place-actions">
            <button
              disabled={!pick.ready}
              onClick={() =>
                pick.arm({ kind: 'building', label: 'skull (building)', targets: 'buildings' })
              }
            >
              Place on board
            </button>
            <button onClick={() => setDialogOpen(true)}>Place all…</button>
          </div>
        </>
      )}
      {dialogOpen && <SkullAssignDialog onClose={() => setDialogOpen(false)} />}
    </section>
  );
}
