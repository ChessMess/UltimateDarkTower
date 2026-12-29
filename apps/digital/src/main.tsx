import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { companionLink, startAutosave, useGameStore } from '@/state/gameStore';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// Resume the last game on refresh (PRD-04 FR-04.7): loads before the first paint, and a
// missing/malformed save can't crash boot — `loadSession` returns false or sets `staleSession`.
// Not a companion's game, which the companion keeps: it would replace the one saved here.
const link = companionLink;
if (link) {
  window.addEventListener('message', (event) => link.receive(event));
  useGameStore.subscribe(() => link.changed());
} else {
  useGameStore.getState().loadSession();
  startAutosave();
}

// PROTOTYPE: `?variant=` picks one of the screens being tried out, on the dev server only.
const variant = import.meta.env.DEV && new URLSearchParams(window.location.search).get('variant');
const Screen = variant ? lazy(() => import('@/prototypes')) : App;

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense>
        <Screen />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
