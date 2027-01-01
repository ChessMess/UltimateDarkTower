/** The log (`src/log.ts`), newest turn first, to read or to take elsewhere. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clearLog, exportLog, readLog, thisGame, type Entry } from '@/log';
import { logWords } from '@/logWords';

const TECHNICAL = ['link', 'error'];
/** Lines shown at first, and added by Show earlier. */
const PAGE = 300;

/** Lines one after another in the same turn, the newest turn first. */
function turns(entries: Entry[]) {
  const all: { turn: string | null; entries: Entry[] }[] = [];
  for (const e of entries) {
    const last = all.at(-1);
    if (last && last.turn === e.turn) last.entries.push(e);
    else all.push({ turn: e.turn, entries: [e] });
  }
  return all.reverse();
}

export function LogDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [every, setEvery] = useState(false);
  const [technical, setTechnical] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [clearing, setClearing] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    void readLog().then(setAll);
  }, []);

  const kept = every ? (all ?? []) : thisGame(all ?? []);
  const lines = kept.filter((e) => e.kind !== 'save' && (technical || !TECHNICAL.includes(e.kind)));
  const clear = async () => {
    if (!clearing) return setClearing(true);
    await clearLog();
    setClearing(false);
    setAll(await readLog());
  };

  return createPortal(
    <dialog ref={dialog} className="wizard log" aria-label="Log" onClose={onClose}>
      <header className="wizard-head">
        <h2>Log</h2>
        <button className="wizard-x" aria-label="Close" onClick={() => dialog.current?.close()}>
          ✕
        </button>
      </header>
      <div className="log-options">
        <label className="wizard-checkbox">
          <input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} />{' '}
          Earlier games too
        </label>
        <label className="wizard-checkbox">
          <input
            type="checkbox"
            checked={technical}
            onChange={(e) => setTechnical(e.target.checked)}
          />{' '}
          Technical lines
        </label>
      </div>
      <div className="wizard-body" tabIndex={0} role="region" aria-label="Lines">
        {all && !lines.length && <p>Nothing yet.</p>}
        {turns(lines.slice(-shown)).map((group) => (
          <section key={`${group.entries[0].at} ${group.turn}`}>
            <h3>
              {group.turn
                ? `Month ${group.turn.split('.')[0]}, turn ${group.turn.split('.')[1]}`
                : 'Before a game'}
            </h3>
            <ol>
              {group.entries.map((e, i) => (
                <li key={i}>
                  <time dateTime={new Date(e.at).toISOString()}>
                    {new Date(e.at).toLocaleTimeString()}
                  </time>
                  <span>{logWords(e)}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {lines.length > shown && (
          <button onClick={() => setShown(shown + PAGE)}>Show earlier</button>
        )}
      </div>
      <p className="muted" role="status">
        {failed
          ? 'It could not be exported.'
          : 'The exported file holds whole saved games, with the order of the decks.'}
      </p>
      <div className="wizard-actions">
        <button onClick={() => void exportLog(kept).catch(() => setFailed(true))}>Export</button>
        <button onClick={() => void clear()}>{clearing ? 'Clear every game?' : 'Clear'}</button>
      </div>
    </dialog>,
    document.querySelector('.table') ?? document.body,
  );
}
