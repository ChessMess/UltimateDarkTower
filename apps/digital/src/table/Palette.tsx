/** The command bar: ⌘K or /, then type to find an action and do it. */
import { useEffect, useRef, useState } from 'react';
import { allCommands, search, type Command } from './commands';

export function Palette({ onRun }: { onRun?: (c: Command) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<Command[]>([]);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const open = () => {
    setAll(allCommands());
    setQ('');
    setAt(0);
    ref.current?.showModal();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        if (!ref.current?.open) open();
      }
    };
    const onOpen = () => open();
    window.addEventListener('keydown', onKey);
    window.addEventListener('table:palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('table:palette', onOpen);
    };
  }, []);
  const hits = search(all, q);
  const run = (c: Command | undefined) => {
    if (!c) return;
    ref.current?.close();
    c.run();
    onRun?.(c);
  };
  return (
    <dialog
      ref={ref}
      className="palette"
      aria-label="Find an action"
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <input
        value={q}
        placeholder="Try “next turn”, “warlord +3” or “dragons bone hills”"
        aria-label="Find an action"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-hits"
        aria-activedescendant={hits[at] ? `hit-${at}` : undefined}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setAt((i) => Math.min(hits.length - 1, i + 1));
          else if (e.key === 'ArrowUp') setAt((i) => Math.max(0, i - 1));
          else if (e.key === 'Enter') run(hits[at]);
          else return;
          e.preventDefault();
        }}
      />
      <ul id="palette-hits" role="listbox" aria-label="Matches">
        {hits.map((c, i) => (
          <li
            // A row keeps nothing of its own.
            key={i}
            id={`hit-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => run(c)}
          >
            <span>{c.label}</span>
            <small>{c.hint}</small>
          </li>
        ))}
        {hits.length === 0 && (
          <li className="none">Nothing matches. Try a hero or foe, then a place.</li>
        )}
      </ul>
    </dialog>
  );
}
export const openPalette = () => window.dispatchEvent(new Event('table:palette'));
