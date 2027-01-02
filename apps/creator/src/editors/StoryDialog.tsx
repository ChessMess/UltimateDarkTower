// The story's full-screen pages: when the adversary arrives, is beaten or wins, and when a quest is completed.

import { useEffect, useRef, useState } from 'react';
import { getUDTReferenceLayer } from '@udtc/adapters';
import { useCreatorStore, type StoryPage, type StoryPagePatch } from '../store';
import { asObj } from '../utils/objectHelpers';
import { MediaPicker } from './inspector/MediaEditor';
import './about.css';

const ADVERSARY_PAGES = [
  ['arrival', 'Arrives'],
  ['epilogue', 'Is beaten (victory)'],
  ['defeat', 'Wins (defeat)'],
] as const;

export function StoryDialog({ onClose }: { onClose: () => void }) {
  const doc = useCreatorStore((s) => s.schemaDoc);
  const update = useCreatorStore((s) => s.updateStoryPage);
  const [chosen, setChosen] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  if (!doc) return null;

  const library = asObj(doc.library) ?? {};
  const adversary = asObj(library.adversary);
  const adversaryId = adversary?.foeId ?? asObj(asObj(doc.setup)?.selections)?.adversaryId;
  const files = asObj(library.resources) ?? {};
  type Row = { key: string; name: string; page: StoryPage; now?: StoryPagePatch };
  const adversaryRows: Row[] = adversaryId
    ? ADVERSARY_PAGES.map(([id, name]) => ({
        key: id,
        name,
        page: { adversary: id },
        now: asObj(adversary?.[id]),
      }))
    : [];
  const questRows: Row[] = Object.entries(asObj(library.quests) ?? {}).map(([id, quest]) => ({
    key: `quest:${id}`,
    name: String(asObj(quest)?.name ?? id),
    page: { quest: id },
    now: asObj(asObj(quest)?.scene),
  }));
  const rows = [...adversaryRows, ...questRows];
  const row = rows.find((r) => r.key === chosen) ?? rows[0];
  const adversaryName = String(
    adversary?.name ??
      getUDTReferenceLayer().adversaryRoster.find((a) => a.id === adversaryId)?.name ??
      adversaryId,
  );
  const list = (title: string, items: Row[], none: string) => (
    <>
      <h2>{title}</h2>
      {!items.length && <p>{none}</p>}
      {items.map((r) => (
        <button
          key={r.key}
          type="button"
          aria-current={r === row || undefined}
          onClick={() => setChosen(r.key)}
        >
          {r.name}
          <small>{!r.now ? 'Empty' : r.now.text?.trim() ? 'Written' : 'Needs words'}</small>
        </button>
      ))}
    </>
  );

  return (
    <dialog ref={dialog} className="about story" aria-labelledby="story-title" onClose={onClose}>
      <div className="about-form">
        <h1 id="story-title">Story pages</h1>
        <p>
          Each one fills the screen at a big moment. For an opening, or anything else along the way,
          add a Cutscene step to the canvas.
        </p>
        <div className="story-cols">
          <nav aria-label="Pages">
            {list(
              adversaryId ? adversaryName : 'The adversary',
              adversaryRows,
              'Choose an adversary under Setup first.',
            )}
            {list('When a quest is completed', questRows, 'This scenario has no quests yet.')}
          </nav>
          {row && (
            // Keyed by page: a file still being added goes to the page it was chosen for.
            <section key={row.key} aria-label={row.name}>
              <label>
                Words
                <textarea
                  rows={7}
                  maxLength={1200}
                  value={row.now?.text ?? ''}
                  onChange={(e) => update(row.page, { text: e.target.value })}
                />
                <small>
                  Leave an empty line before what the player gains or loses. That part is shown in
                  gold.
                </small>
              </label>
              {row.now && !row.now.text?.trim() && (
                <p role="alert" className="story-needs">
                  This page needs some words before the scenario can be exported.
                </p>
              )}
              <div className="story-files">
                <MediaPicker
                  label="Picture"
                  kind="images"
                  accept="image/*"
                  value={row.now?.artRef}
                  files={(asObj(files.images) ?? {}) as Record<string, string>}
                  onChange={(artRef) => update(row.page, { artRef })}
                />
                <MediaPicker
                  label="Sound"
                  kind="sounds"
                  accept="audio/*"
                  value={row.now?.soundRef}
                  files={(asObj(files.sounds) ?? {}) as Record<string, string>}
                  onChange={(soundRef) => update(row.page, { soundRef })}
                />
              </div>
              <p>A wide picture fills the screen. A tall one stands beside the words.</p>
            </section>
          )}
        </div>
        <footer>
          <button type="button" className="toolbar-btn" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}
