// The scenario's About page: what players read before they play. All of it travels inside the scenario file.

import { useEffect, useRef, useState } from 'react';
import { aboutMarkdown, type AboutDoc } from '@udtc/adapters';
import { useCreatorStore } from '../store';
import { imagesOf } from '../decks/shared';
import { ImagePicker } from '../decks/ImagePicker';
import { AssetManagerDialog } from '../decks/AssetManagerDialog';
import './about.css';

type Meta = AboutDoc['meta'];
type About = NonNullable<Meta['about']>;
type Credit = NonNullable<Meta['credits']>[number];

/** Leaves out what's blank: the format has no empty fields. */
const filled = <T extends object>(o: T): T | undefined => {
  const kept = Object.entries(o).filter(([, v]) => v !== undefined && v !== '');
  return kept.length ? (Object.fromEntries(kept) as T) : undefined;
};

const CREDIT_FIELDS = [
  ['title', 'What it is'],
  ['by', 'Who made it'],
  ['license', 'License'],
  ['url', 'Link (https://…)'],
] as const;

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const doc = useCreatorStore((s) => s.schemaDoc);
  const update = useCreatorStore((s) => s.updateScenarioMeta);
  const setImage = useCreatorStore((s) => s.updateResourceImage);
  const [managing, setManaging] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  if (!doc) return null;

  const meta = doc.meta as unknown as Meta;
  const about = meta.about ?? {};
  const credits = meta.credits ?? [];
  const links = meta.designer?.links ?? [];
  const setAbout = (patch: About) => update({ about: filled({ ...about, ...patch }) });
  const setCredits = (next: Credit[]) => update({ credits: next.length ? next : undefined });
  const setDesigner = (patch: object) => update({ designer: { ...meta.designer, ...patch } });
  const images = imagesOf(doc);
  const close = () => {
    // A row added and never filled in would only leave an error behind.
    const kept = credits.filter((c) => filled(c));
    if (kept.length < credits.length) setCredits(kept);
    onClose();
  };

  const saveMarkdown = () => {
    const url = URL.createObjectURL(
      new Blob([aboutMarkdown(doc as unknown as AboutDoc)], { type: 'text/markdown' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meta.title.replace(/[\\/:*?"|]/g, '') || 'scenario'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <dialog ref={dialog} className="about" aria-labelledby="about-title" onClose={close}>
      <div className="about-form">
        <h1 id="about-title">About this scenario</h1>
        <p>Players can read this page before they play. It’s saved inside the scenario file.</p>

        <div className="about-row">
          <div className="about-field">
            Cover picture
            <ImagePicker
              images={images}
              value={about.coverRef}
              onChange={(coverRef) => setAbout({ coverRef })}
              onManage={() => setManaging(true)}
            />
          </div>
          <label>
            Players
            <input
              value={about.players ?? ''}
              maxLength={60}
              placeholder="1"
              onChange={(e) => setAbout({ players: e.target.value })}
            />
          </label>
          <label>
            Play time
            <input
              value={about.playTime ?? ''}
              maxLength={60}
              placeholder="About 2 hours"
              onChange={(e) => setAbout({ playTime: e.target.value })}
            />
          </label>
          <label>
            Difficulty
            <input
              value={about.difficulty ?? ''}
              maxLength={60}
              placeholder="Heroic"
              onChange={(e) => setAbout({ difficulty: e.target.value })}
            />
          </label>
        </div>

        <label>
          Introduction
          <textarea
            rows={3}
            value={meta.description ?? ''}
            placeholder="What is the story, in two or three sentences?"
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        <label>
          Notes
          <textarea
            rows={10}
            value={about.notes ?? ''}
            maxLength={20000}
            placeholder="House rules, tips, thanks, what changed in this version…"
            onChange={(e) => setAbout({ notes: e.target.value })}
          />
          <small>
            ## makes a heading, - a list, **bold**, *italics* and [words](https://…) a link.
          </small>
        </label>

        <div className="about-row">
          <label>
            Author
            <input
              required
              value={meta.designer?.name ?? ''}
              onChange={(e) => setDesigner({ name: e.target.value })}
            />
          </label>
          <label>
            Author’s page
            <input
              type="url"
              value={links[0]?.url ?? ''}
              placeholder="https://…"
              onChange={(e) => {
                const url = e.target.value;
                const next = url ? [{ ...links[0], url }, ...links.slice(1)] : links.slice(1);
                setDesigner({ links: next.length ? next : undefined });
              }}
            />
          </label>
          <label>
            Version
            <input
              required
              pattern="\d+\.\d+\.\d+"
              title="Three numbers, such as 1.0.0"
              value={meta.scenarioVersion ?? ''}
              onChange={(e) => update({ scenarioVersion: e.target.value })}
            />
          </label>
          <label>
            License
            <input
              value={meta.license ?? ''}
              placeholder="CC BY-NC 4.0"
              onChange={(e) => update({ license: e.target.value })}
            />
          </label>
        </div>

        <fieldset>
          <legend>Credits</legend>
          <p>Name everyone whose pictures, music or ideas you used.</p>
          {credits.map((credit, i) => (
            <div className="about-row" key={i}>
              {CREDIT_FIELDS.map(([field, name]) => (
                <input
                  key={field}
                  aria-label={`Credit ${i + 1}: ${name}`}
                  placeholder={name}
                  required={field === 'title'}
                  {...(field === 'url' && { type: 'url', pattern: 'https://.+' })}
                  maxLength={field === 'license' ? 100 : field === 'url' ? undefined : 200}
                  value={credit[field] ?? ''}
                  onChange={(e) =>
                    setCredits(
                      credits.map((c, k) =>
                        k === i ? { title: '', ...filled({ ...c, [field]: e.target.value }) } : c,
                      ),
                    )
                  }
                />
              ))}
              <button
                type="button"
                className="toolbar-btn"
                aria-label={`Remove credit ${i + 1}`}
                onClick={() => setCredits(credits.filter((_, k) => k !== i))}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => setCredits([...credits, { title: '' }])}
          >
            Add a credit
          </button>
        </fieldset>

        <footer>
          <button type="button" className="toolbar-btn" onClick={saveMarkdown}>
            Export as .md
          </button>
          <button type="button" className="toolbar-btn" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </footer>
      </div>
      {managing && (
        <AssetManagerDialog
          doc={doc}
          images={images}
          onSetImage={setImage}
          onClose={() => setManaging(false)}
        />
      )}
    </dialog>
  );
}
