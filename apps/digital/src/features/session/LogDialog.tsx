/** The log (`src/log.ts`), newest turn first, to read or to take elsewhere. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clearLog, exportLog, readLog, thisGame, type Entry } from '@/log';
import { finds, logWords, SHOWS } from '@/logWords';

/** Lines shown at first, and added by Show earlier. */
const PAGE = 300;

const heading = (turn: string | null) => {
  const [month, n] = turn?.split('.') ?? [];
  return month ? `Month ${month}, turn ${n}` : 'Before a game';
};
type Line = Entry & { words: string };

/** Lines one after another in the same turn, the newest turn first. */
function turns(entries: Line[]) {
  const all: { turn: string | null; entries: Line[] }[] = [];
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
  const [show, setShow] = useState('The game');
  const [look, setLook] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [clearing, setClearing] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    void readLog().then(setAll);
  }, []);

  const kept = useMemo(() => (every ? (all ?? []) : thisGame(all ?? [])), [all, every]);
  const lines = useMemo(
    () => kept.filter(SHOWS[show]).map((e): Line => ({ ...e, words: logWords(e) })),
    [kept, show],
  );
  const found = useMemo(
    () => lines.filter((e) => finds(`${heading(e.turn)}: ${e.words}`, look)),
    [lines, look],
  );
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
        <select
          aria-label="Show"
          value={show}
          onChange={(e) => {
            setShow(e.target.value);
            setShown(PAGE);
          }}
        >
          {Object.keys(SHOWS).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search the log"
          placeholder="Search"
          value={look}
          onChange={(e) => {
            setLook(e.target.value);
            setShown(PAGE);
          }}
        />
        <label className="wizard-checkbox">
          <input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} />{' '}
          Earlier games too
        </label>
      </div>
      <div className="wizard-body" tabIndex={0} role="region" aria-label="Lines">
        {all && !found.length && <p>{lines.length ? 'No line has that.' : 'Nothing to show.'}</p>}
        {turns(found.slice(-shown)).map((group) => (
          <section key={`${group.entries[0].at} ${group.turn}`}>
            <h3>{heading(group.turn)}</h3>
            <ol>
              {group.entries.map((e, i) => (
                <li key={i}>
                  <time dateTime={new Date(e.at).toISOString()}>
                    {new Date(e.at).toLocaleTimeString()}
                  </time>
                  <span>{e.words}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {found.length > shown && (
          <button onClick={() => setShown(shown + PAGE)}>Show earlier</button>
        )}
      </div>
      <p className="muted" role="status">
        {failed
          ? 'It could not be exported.'
          : (look.trim() ? `${found.length} of ${lines.length} lines. ` : '') +
            'The exported file has every line, and whole saved games with the order of the decks.'}
      </p>
      <div className="wizard-actions">
        <button onClick={() => void exportLog(kept).catch(() => setFailed(true))}>Export</button>
        <button onClick={() => void clear()}>{clearing ? 'Clear every game?' : 'Clear'}</button>
      </div>
    </dialog>,
    document.querySelector('.table') ?? document.body,
  );
}
