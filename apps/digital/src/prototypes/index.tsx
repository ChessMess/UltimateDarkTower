/**
 * PROTOTYPE: three steps towards a better table, on the real store. `?variant=` picks one; 0 is today's screen, for
 * comparison. See README.md. Not for `main`.
 */
import { lazy, Suspense, useEffect } from 'react';
import { App } from '@/app/App';
import { companionLink, useGameStore } from '@/state/gameStore';
import { loadDemo } from './demo';
import { Switcher } from './Switcher';
import './base.css';

const params = new URLSearchParams(window.location.search);
const variant = Math.min(3, Math.max(0, Number(params.get('variant')) || 0));
const Screen = [
  App,
  lazy(() => import('./One')),
  lazy(() => import('./Two')),
  lazy(() => import('./Three')),
][variant];

/** Never opens on an empty board: the sample game, unless there's one here already. */
function useDemo() {
  const board = useGameStore((s) => s.boardSource);
  useEffect(() => {
    if (!board || companionLink) return;
    if (params.has('demo') || useGameStore.getState().session.playerBoards.length === 0) loadDemo();
    params.delete('demo');
    history.replaceState(null, '', `?${params}`);
  }, [board]);
}

export default function Prototype() {
  useDemo();
  return (
    <>
      <Suspense>
        <Screen />
      </Suspense>
      <Switcher current={variant} />
    </>
  );
}
