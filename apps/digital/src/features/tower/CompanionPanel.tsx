/** Shown only when a companion app opened the table (see `link/companionLink`). */
import { useState } from 'react';
import { adversaryName } from '@/features/board/boardData';
import { FOE_BY_ID } from '@/lib/udtData';
import { companionLink, useGameStore } from '@/state/gameStore';

export function CompanionStart() {
  const [started, setStarted] = useState(false);
  const start = useGameStore((s) => s.startCompanion);
  if (!companionLink || started) return null;
  return (
    <div className="companion-start" role="dialog" aria-label="Start the virtual tower">
      <p>This table is the tower for your companion app. Keep both windows in view.</p>
      <button
        autoFocus
        onClick={() => {
          setStarted(true);
          start();
        }}
      >
        Start
      </button>
    </div>
  );
}

/** The last foe the app placed, so it's easy to find, and to take back. */
export function ArrivalNote() {
  const arrival = useGameStore((s) => s.arrival);
  const undo = useGameStore((s) => s.undoArrival);
  const dismiss = useGameStore((s) => s.dismissArrival);
  if (!arrival) return null;
  const name = FOE_BY_ID[arrival.foe]?.name ?? adversaryName(arrival.foe);
  return (
    <section className="panel" role="status">
      <h2>{name}</h2>
      <p>Placed at {arrival.location}. It’s selected on the board.</p>
      <div className="board-place-actions">
        <button onClick={dismiss}>OK</button>
        <button onClick={undo}>Undo</button>
      </div>
    </section>
  );
}

export function CompanionPanel() {
  const status = useGameStore((s) => s.companionStatus);
  return (
    <section className="panel">
      <h2>Companion app</h2>
      <p className={`bridge-status${status === 'connected' ? ' is-connected' : ''}`}>
        {status === 'unreadable'
          ? 'This version of the table can’t open the board your app saved. The saved copy is unchanged.'
          : status === 'connected'
            ? 'Connected — the app is driving the tower and keeps this board with its game.'
            : 'Waiting for the app. Connect to the virtual table there.'}
      </p>
    </section>
  );
}
