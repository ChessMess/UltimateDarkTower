/**
 * Bulk skull assignment (PRD-06 skull collection) — the escape hatch for assigning several
 * pending skulls at once, grouped by kingdom. Shell copied from `NewGameWizard`'s
 * wizard-backdrop/wizard/wizard-body/wizard-actions modal.
 */
import { useState } from 'react';
import { buildingAt, destroyedInKingdom, skullsAt, skullsInKingdom } from 'ultimatedarktowerboard';
import { useBoardState, useSkullPool, useSkullSides } from '@/lib/hooks';
import { skullLimit } from '@/sources/ManualBoardSource';
import { buildingLocations, KINGDOMS } from './boardData';

export function SkullAssignDialog({ onClose }: { onClose: () => void }) {
  const boardState = useBoardState();
  const { pending, placeSkulls, adjustPendingSkulls } = useSkullPool();
  const fell = new Map(useSkullSides('plain'));
  const [assignments, setAssignments] = useState<Record<string, number>>({});

  const assignedTotal = Object.values(assignments).reduce((sum, n) => sum + n, 0);
  const remainingPool = Math.max(0, pending - assignedTotal);

  const inc = (loc: string) => {
    if (remainingPool <= 0) return;
    setAssignments((a) => ({ ...a, [loc]: (a[loc] ?? 0) + 1 }));
  };
  const dec = (loc: string) => {
    setAssignments((a) => {
      const next = (a[loc] ?? 0) - 1;
      if (next <= 0) {
        const { [loc]: _drop, ...rest } = a;
        return rest;
      }
      return { ...a, [loc]: next };
    });
  };

  const confirm = () => {
    if (assignedTotal > 0) placeSkulls(assignments);
    onClose();
  };

  if (!boardState) return null;

  return (
    <div className="wizard-backdrop" role="dialog" aria-modal="true" aria-label="Assign skulls">
      <div className="wizard">
        <header className="wizard-head">
          <h2>Assign skulls</h2>
          <button className="wizard-x" onClick={onClose} aria-label="Cancel">
            ✕
          </button>
        </header>

        <div className="board-place-actions">
          <span className="muted">{remainingPool} to place</span>
          <button disabled={remainingPool <= 0} onClick={() => adjustPendingSkulls(-1)}>
            One fewer
          </button>
          <button onClick={() => adjustPendingSkulls(1)}>One more</button>
        </div>

        <div className="wizard-body">
          {/* Where skulls came out comes first: they go on that kingdom's buildings. */}
          {[...KINGDOMS]
            .sort((a, b) => +fell.has(b) - +fell.has(a))
            .map((kingdom) => {
              const locs = buildingLocations(boardState).filter((l) => l.kingdom === kingdom);
              if (locs.length === 0) return null;
              const here = locs.reduce((n, l) => n + (assignments[l.name] ?? 0), 0);
              return (
                <div key={kingdom}>
                  <h3>
                    {kingdom}:{' '}
                    {fell.size > 0
                      ? `${here} of ${fell.get(kingdom) ?? 0} placed`
                      : `${skullsInKingdom(boardState, kingdom)} on it, ${destroyedInKingdom(boardState, kingdom)} destroyed`}
                  </h3>
                  <ul className="rows">
                    {locs.map((loc) => {
                      const current = skullsAt(boardState, loc.name);
                      const assigned = assignments[loc.name] ?? 0;
                      const destroyed = buildingAt(boardState, loc.name).destroyed;
                      const limit = skullLimit(boardState, loc.name);
                      const willDestroy = !destroyed && current + assigned >= limit;
                      return (
                        <li key={loc.name}>
                          <span className={willDestroy ? 'board-destroyed' : ''}>
                            {loc.name}
                            {destroyed
                              ? ' (destroyed)'
                              : willDestroy
                                ? ' — ⚠ destroys this building'
                                : ''}
                          </span>
                          <span className="skull-row-controls">
                            <span className="muted">
                              {current + assigned}
                              {limit < Infinity && ` / ${limit}`}
                            </span>
                            <button
                              disabled={destroyed || assigned <= 0}
                              onClick={() => dec(loc.name)}
                              aria-label={`One fewer on ${loc.name}`}
                            >
                              −
                            </button>
                            <button
                              disabled={destroyed || remainingPool <= 0}
                              onClick={() => inc(loc.name)}
                              aria-label={`One more on ${loc.name}`}
                            >
                              +
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
        </div>

        <footer className="wizard-actions">
          <span className="wizard-spacer" />
          <button onClick={onClose}>Later</button>
          <button className="wizard-start" onClick={confirm} disabled={assignedTotal === 0}>
            Place all
          </button>
        </footer>
      </div>
    </div>
  );
}
