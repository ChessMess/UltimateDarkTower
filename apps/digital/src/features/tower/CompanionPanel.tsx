/** Shown only when a companion app opened the table (see `link/companionLink`). */
import { isMarker, markerName } from '@/features/board/markers';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { adversaryName } from '@/features/board/boardData';
import { builtAt } from '@/lib/monuments';
import { FOE_BY_ID, MONUMENT_CARDS } from '@/lib/udtData';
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
  const name = isMarker(arrival.foe)
    ? markerName(arrival.foe)
    : (FOE_BY_ID[arrival.foe]?.name ?? adversaryName(arrival.foe));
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

/** Monuments lost here that the app still has as built. It has to be told by hand, like the original. */
export function LostMonumentNote() {
  const lost = useGameStore(
    useShallow((s) =>
      Object.entries(s.session.progress.monuments ?? {}).flatMap(([id, state]) =>
        s.boardState && state === 1 && !builtAt(s.boardState, id)
          ? [MONUMENT_CARDS.find((m) => m.id === id)?.name ?? id]
          : [],
      ),
    ),
  );
  if (!companionLink || lost.length === 0) return null;
  return (
    <section className="panel" role="status">
      <h2>{lost.join(', ')}</h2>
      <p>Destroyed here. Hold its button on your app’s Monument screen to mark it there too.</p>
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
