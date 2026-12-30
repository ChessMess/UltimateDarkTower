import { useState } from 'react';
import { NewGameWizard } from '@/features/session/NewGameWizard';

/** An empty table: where a first visit starts. */
export function Welcome() {
  const [setup, setSetup] = useState(false);
  return (
    <section className="panel welcome">
      <h2>The table is ready</h2>
      <p>Choose your heroes and foes. A game you exported opens from the Game menu.</p>
      <button onClick={() => setSetup(true)}>New game</button>
      {setup && <NewGameWizard onClose={() => setSetup(false)} />}
    </section>
  );
}
