// "What do you want to make?", and the short page a foe is made on. They lie over the scenario editor, so
// an open scenario stays as it is.
import {
  articleOf,
  getUDTReferenceLayer,
  HOMEBREW_LIMITS,
  homebrewLabel,
  officialFoe,
  type HomebrewFoe,
} from '@udtc/adapters';
import { ThemeToggle } from '@udtc/theme';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  allDrafts,
  deleteDraft,
  download,
  forExport,
  newDraft,
  readFoeFile,
  saveDraft,
  type Draft,
} from './foes';
import { cutout, open, square } from './pictures';
import './homebrew.css';

const AI_GUIDE =
  'https://github.com/ChessMess/UltimateDarkTower/blob/main/docs/creator/ai-quickstart.md';
const { foes: OFFICIAL, audioLibrary } = getUDTReferenceLayer();
const SOUNDS = new Map<string, [string, string][]>();
for (const [key, { name, category }] of Object.entries(audioLibrary))
  SOUNDS.set(category, [...(SOUNDS.get(category) ?? []), [key, name]]);

const said = (e: unknown) =>
  e instanceof DOMException
    ? 'This browser’s storage is full or blocked, so foes can’t be kept in it. Export yours instead.'
    : e instanceof Error
      ? e.message
      : String(e);

export function HomebrewPages({
  onEditor,
  onNewScenario,
}: {
  onEditor: () => void;
  onNewScenario: () => void;
}) {
  const [draft, setDraft] = useState<Draft>();
  // Set while the browser couldn't keep the foe that's open.
  const lost = useRef(false);
  const leave = (go: () => void) => () => {
    if (
      lost.current &&
      !window.confirm('This foe couldn’t be saved in this browser. Leave without it?')
    )
      return;
    lost.current = false;
    go();
  };
  return (
    <div className="hb">
      <div className="creator-topbar">
        <span className="title">UltimateDarkTower Creator</span>
        <span style={{ flex: 1 }} />
        {draft && (
          <button className="switch-link" onClick={leave(() => setDraft(undefined))}>
            ← All homebrew
          </button>
        )}
        <button className="switch-link" onClick={leave(onEditor)}>
          Scenario editor
        </button>
        <ThemeToggle />
      </div>
      {draft ? (
        <FoePage key={draft.foe.id} start={draft} lost={lost} />
      ) : (
        <Start onOpen={setDraft} onNewScenario={onNewScenario} />
      )}
    </div>
  );
}

function Start({
  onOpen,
  onNewScenario,
}: {
  onOpen: (d: Draft) => void;
  onNewScenario: () => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [wrong, setWrong] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const attempt = (what: () => Promise<unknown>) => {
    setWrong('');
    what().catch((e: unknown) => setWrong(said(e)));
  };
  const refresh = async () => setDrafts(await allDrafts());
  useEffect(() => {
    allDrafts().then(setDrafts, (e: unknown) => setWrong(said(e)));
  }, []);
  const ready = drafts.map(forExport).filter((x) => !x.wrong.length);
  return (
    <main className="hb-start">
      <h1>What do you want to make?</h1>
      <div className="hb-kinds">
        <button onClick={() => onOpen(newDraft())}>
          <b>Foe</b>
          <span>An official foe with a new name, pictures and tower sound. It plays the same.</span>
          <small>One short page</small>
        </button>
        <button onClick={onNewScenario}>
          <b>Scenario</b>
          <span>A full game with its own story, events and goals.</span>
          <small>The full editor</small>
        </button>
      </div>
      <p>
        <a href={AI_GUIDE} target="_blank" rel="noopener noreferrer">
          Make a scenario with an AI
        </a>{' '}
        (opens a guide in a new tab)
      </p>

      <h2>Your foes</h2>
      {drafts.length === 0 && <p className="hb-quiet">None yet. They’re kept in this browser.</p>}
      <ul className="hb-list">
        {drafts.map((d) => (
          <li key={d.foe.id}>
            {d.foe.picture ? <img src={d.foe.picture} alt="" /> : <i />}
            <span>
              <b>{d.foe.plural || 'No name yet'}</b>
              <small>Based on {officialFoe(d.foe.basedOn)?.name}</small>
            </span>
            <button onClick={() => onOpen(d)}>Open</button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    `Delete ${d.foe.plural || 'this foe'} from this browser? Exported files aren’t affected.`,
                  )
                )
                  attempt(async () => {
                    await deleteDraft(d.foe.id);
                    await refresh();
                  });
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div className="hb-row">
        <button onClick={() => file.current?.click()}>Open a foe file…</button>
        {ready.length > 1 && (
          <button
            title="One file for each finished foe. Your browser may ask to allow several downloads."
            onClick={() =>
              attempt(async () => {
                for (const x of ready) {
                  download(x.file);
                  await saveDraft(x.draft);
                }
                await refresh();
              })
            }
          >
            Export all ({ready.length})
          </button>
        )}
      </div>
      {wrong && (
        <p className="hb-wrong" role="alert">
          {wrong}
        </p>
      )}
      <input
        ref={file}
        type="file"
        accept=".json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f)
            attempt(async () => {
              const d = await readFoeFile(f);
              const here = drafts.find((x) => x.foe.id === d.foe.id);
              if (
                here &&
                !window.confirm(
                  `Replace the copy of ${here.foe.plural || 'this foe'} in this browser with the file’s?`,
                )
              )
                return;
              await saveDraft(d);
              onOpen(d);
            });
        }}
      />
    </main>
  );
}

function FoePage({ start, lost }: { start: Draft; lost: RefObject<boolean> }) {
  const [draft, setDraft] = useState(start);
  const [kept, setKept] = useState<'yes' | 'saving' | 'no'>('yes');
  const latest = useRef(start);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { foe } = draft;

  const keep = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    saveDraft(latest.current).then(
      () => {
        lost.current = false;
        if (timer.current === undefined) setKept('yes');
      },
      () => {
        lost.current = true;
        setKept('no');
      },
    );
  };
  const change = (next: Draft) => {
    latest.current = next;
    setDraft(next);
    setKept('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(keep, 400);
  };
  // Leaving the page doesn't wait for the pause. Closing the tab can't: it asks, while anything isn't saved.
  useEffect(() => {
    const now = () => timer.current !== undefined && keep();
    const ask = (e: BeforeUnloadEvent) => {
      if (timer.current === undefined && !lost.current) return;
      now();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', ask);
    return () => {
      window.removeEventListener('beforeunload', ask);
      now();
    };
  }, []);
  const set = (part: Partial<HomebrewFoe>) => {
    const next = { ...latest.current.foe, ...part };
    for (const k of Object.keys(part) as (keyof HomebrewFoe)[])
      if (part[k] === undefined) delete next[k];
    change({ ...latest.current, foe: next });
  };

  const official = officialFoe(foe.basedOn)!;
  const { wrong } = forExport(draft);
  const made = homebrewLabel(foe);
  const field = (key: 'name' | 'plural' | 'author', label: string, hint: string) => (
    <label>
      {label}
      <input
        value={foe[key] ?? ''}
        placeholder={hint}
        maxLength={key === 'author' ? HOMEBREW_LIMITS.author : HOMEBREW_LIMITS.name}
        onChange={(e) => set({ [key]: e.target.value || (key === 'author' ? undefined : '') })}
      />
    </label>
  );
  return (
    <main className="hb-foe">
      <div className="hb-form">
        <header>
          <h1>{foe.plural || 'New foe'}</h1>
          <span className="hb-label">{made.label}</span>
          <span className={kept === 'no' ? 'hb-wrong' : 'hb-quiet'} role="status">
            {kept === 'no'
              ? 'Not saved: this browser’s storage is full or blocked. Export it now.'
              : kept === 'saving'
                ? 'Saving…'
                : 'Saved in this browser'}
          </span>
          <button
            className="hb-main"
            disabled={wrong.length > 0}
            onClick={() => {
              const x = forExport(latest.current);
              download(x.file);
              change(x.draft);
            }}
          >
            Export
          </button>
        </header>

        <section>
          <h2>1 · Based on</h2>
          <label>
            Official foe
            <select value={foe.basedOn} onChange={(e) => set({ basedOn: e.target.value })}>
              {[2, 3, 4].map((level) => (
                <optgroup key={level} label={`Level ${level}`}>
                  {OFFICIAL.filter((f) => f.level === level).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <p className="hb-quiet">
            Level {official.level}. Players use the {official.name} figures, and it fights, moves
            and strikes like them.
          </p>
        </section>

        <section>
          <h2>2 · Names</h2>
          <div className="hb-two">
            {field('name', 'For one', 'Bog Hag')}
            {field('plural', 'For many', 'Bog Hags')}
            <label>
              Before the name
              <select
                value={foe.article ?? ''}
                onChange={(e) =>
                  set({ article: (e.target.value || undefined) as HomebrewFoe['article'] })
                }
              >
                <option value="">Automatic</option>
                <option value="a">a</option>
                <option value="an">an</option>
              </select>
            </label>
            {foe.name && foe.plural && (
              <p className="hb-quiet">
                “{foe.plural} strike!” · “if {articleOf(foe)} {foe.name} is on your space”
              </p>
            )}
          </div>
        </section>

        <section>
          <h2>3 · Looks</h2>
          <p className="hb-quiet">Anything you leave out stays like {official.name}.</p>
          <div className="hb-pics">
            <Picture
              label="Picture"
              hint="Square. Shown almost everywhere."
              url={foe.picture}
              onSet={(picture) => set({ picture })}
            />
            <Picture
              label="Card back"
              hint="Square, in a small diamond. Otherwise the picture."
              url={foe.cardBack}
              onSet={(cardBack) => set({ cardBack })}
            />
            <Picture
              label="Cut-out"
              hint="With a clear background, for the big picture in a battle. Otherwise the picture, in a frame."
              url={foe.cutout}
              clear
              onSet={(c) => set({ cutout: c })}
            />
          </div>
          <label>
            Tower sound
            <select
              value={foe.sound ?? ''}
              onChange={(e) => set({ sound: e.target.value || undefined })}
            >
              <option value="">Same as {official.name}</option>
              {[...SOUNDS].map(([category, list]) => (
                <optgroup key={category} label={category}>
                  {list.map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        </section>

        <section>
          <h2>4 · Credits</h2>
          {field('author', 'Made by', 'Your name or nickname')}
          <label>
            Pictures by, and where they’re from
            <textarea
              rows={2}
              maxLength={HOMEBREW_LIMITS.credits}
              value={foe.credits ?? ''}
              onChange={(e) => set({ credits: e.target.value || undefined })}
            />
          </label>
          <p className="hb-quiet">Only share pictures you made or have permission to use.</p>
        </section>
      </div>

      <aside>
        <h2>What players see</h2>
        <figure className="hb-card">
          {foe.picture ? (
            <img src={foe.picture} alt="" />
          ) : (
            <div>The official {official.name} picture</div>
          )}
          <b>{foe.plural || 'No name yet'}</b>
          <small>Level {official.level}</small>
        </figure>
        <div className="hb-says">
          <span className="hb-label">{made.label}</span>
          <p>{made.says}.</p>
        </div>
        <p className="hb-quiet">
          Players always see this label. It’s worked out from the file, so it can’t be changed.
        </p>
        {wrong.length > 0 && (
          <div>
            <b>Before you can export</b>
            <ul>
              {wrong.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="hb-quiet">
          The exported file is the copy to keep and share. A browser’s storage can be cleared.
          {foe.version > 1 && ` This is version ${foe.version}.`}
        </p>
      </aside>
    </main>
  );
}

function Picture(p: {
  label: string;
  hint: ReactNode;
  url?: string;
  clear?: boolean;
  onSet: (url: string | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState('');
  // The author's own picture, until the page closes, so the square can be moved along it.
  const [source, setSource] = useState<ImageBitmap>();
  const [at, setAt] = useState(0.5);
  const attempt = (what: () => void) => {
    setWrong('');
    try {
      what();
    } catch (e) {
      setWrong(said(e));
    }
  };
  const choose = async (file: File) => {
    try {
      const pic = await open(file);
      attempt(() => {
        p.onSet(p.clear ? cutout(pic) : square(pic, 0.5));
        setSource(pic);
        setAt(0.5);
      });
    } catch (e) {
      setWrong(said(e));
    }
  };
  return (
    <div className="hb-pic">
      {p.url ? <img className={p.clear ? 'clear' : ''} src={p.url} alt="" /> : <i />}
      <div>
        <b>{p.label}</b>
        <small>{p.hint}</small>
        <span className="hb-row">
          <button
            aria-label={`${p.url ? 'Change' : 'Choose'}: ${p.label}`}
            onClick={() => input.current?.click()}
          >
            {p.url ? 'Change' : 'Choose'}
          </button>
          {p.url && (
            <button
              aria-label={`Remove: ${p.label}`}
              onClick={() => {
                setSource(undefined);
                p.onSet(undefined);
              }}
            >
              Remove
            </button>
          )}
        </span>
        {p.url && !p.clear && source && source.width !== source.height && (
          <label>
            Move the square
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={at}
              onChange={(e) => {
                setAt(+e.target.value);
                attempt(() => p.onSet(square(source, +e.target.value)));
              }}
            />
          </label>
        )}
        {wrong && (
          <small className="hb-wrong" role="alert">
            {wrong}
          </small>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label={p.label}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void choose(f);
        }}
      />
    </div>
  );
}
