import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { watchGame } from '@/gameLog';
import { by, catchErrors, trimLog } from '@/log';
import { companionLink, startAutosave, useGameStore } from '@/state/gameStore';
import './index.css';

catchErrors();
void trimLog();
watchGame();

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// Resume the last game on refresh (PRD-04 FR-04.7): loads before the first paint, and a
// missing/malformed save can't crash boot — `loadSession` returns false or sets `staleSession`.
// Not a companion's game, which the companion keeps: it would replace the one saved here.
const link = companionLink;
if (link) {
  window.addEventListener('message', (event) => by('companion', () => link.receive(event)));
  useGameStore.subscribe(() => link.changed());
} else {
  useGameStore.getState().loadSession();
  startAutosave();
}

const params = new URLSearchParams(window.location.search);
// `?classic` is the plainer screen, with the same game: for a slower computer, or by choice.
const Screen = params.has('classic')
  ? lazy(() => import('@/app/App').then((m) => ({ default: m.App })))
  : lazy(() => import('@/table/Table'));

// `?sample` lays out a game to look at. It replaces the saved one, so only on the dev server.
if (import.meta.env.DEV && params.has('sample') && !link) {
  void import('@/table/demo').then(({ loadDemo }) => {
    // Once the board is there and the saved game is on it, or that would land on top.
    const off = useGameStore.subscribe(() => queueMicrotask(go));
    const go = () => {
      if (!params.has('sample') || !useGameStore.getState().boardSource) return;
      off();
      loadDemo();
      params.delete('sample');
      history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
    };
    go();
  });
}

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
