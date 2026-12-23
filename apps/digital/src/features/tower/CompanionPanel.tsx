/** Shown only when a companion app opened the table (see `link/companionLink`). */
import { useState } from 'react';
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

export function CompanionPanel() {
  const status = useGameStore((s) => s.companionStatus);
  return (
    <section className="panel">
      <h2>Companion app</h2>
      <p className={`bridge-status${status === 'connected' ? ' is-connected' : ''}`}>
        {status === 'connected'
          ? 'Connected — the app is driving the tower.'
          : 'Waiting for the app. Connect to the virtual table there.'}
      </p>
    </section>
  );
}
