import { createLocationPickStore } from 'ultimatedarktowerboard';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useGameStore } from '@/state/gameStore';
import { usePickOnBoard } from './hooks';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Pick = ReturnType<typeof usePickOnBoard>;
const request = { kind: 'foe', label: '', targets: 'all' } as const;

it('answers only the panel that asked, once unless it wants more', () => {
  const store = createLocationPickStore();
  useGameStore.setState({ boardLocationPick: store });
  const [one, two] = [vi.fn(), vi.fn(() => true)];
  const panels: Pick[] = [];
  function Panel({ n, onPick }: { n: number; onPick: () => boolean | void }) {
    panels[n] = usePickOnBoard(onPick);
    return null;
  }
  const root = createRoot(document.createElement('div'));
  act(() =>
    root.render([<Panel key="a" n={0} onPick={one} />, <Panel key="b" n={1} onPick={two} />]),
  );

  act(() => panels[0].arm({ ...request }));
  expect(panels.map((p) => p.armed)).toEqual([true, false]);
  act(() => store.pick('Bone Hills'));
  expect(one).toHaveBeenCalledWith('Bone Hills');
  expect(two).not.toHaveBeenCalled();
  expect(store.isArmed()).toBe(false);

  // The second takes over from the first, and keeps going.
  act(() => panels[0].arm({ ...request }));
  act(() => panels[1].arm({ ...request }));
  act(() => store.pick('Dayside'));
  act(() => store.pick('Anza'));
  expect(one).toHaveBeenCalledOnce();
  expect(two).toHaveBeenCalledTimes(2);
  expect(panels.map((p) => p.armed)).toEqual([false, true]);
  act(() => root.unmount());
  expect(store.isArmed()).toBe(false);
});
