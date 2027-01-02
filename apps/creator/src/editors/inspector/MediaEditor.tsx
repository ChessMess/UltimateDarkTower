import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { resizeAndEncode } from '../../decks/imageUtils';
import { useCreatorStore, type ResourceKind } from '../../store';
import { asObj } from '../../utils/objectHelpers';
import { slugify } from '../../utils/scaffold';
import type { NodeEditorProps } from './registry';
import { Field, Select, control, section } from './fields';

type Ref = 'videoRef' | 'imageRef' | 'soundRef';

const REFS: Record<Ref, { label: string; kind: ResourceKind; accept: string }> = {
  videoRef: { label: 'Video', kind: 'videos', accept: 'video/*' },
  imageRef: { label: 'Picture', kind: 'images', accept: 'image/*' },
  soundRef: { label: 'Sound', kind: 'sounds', accept: 'audio/*' },
};
/** What each media step can carry, and whether it can have words. */
const PARTS: Record<string, { refs: Ref[]; text?: string }> = {
  'media.playVideo': { refs: ['videoRef'], text: 'Words under it' },
  'media.playSound': { refs: ['soundRef'] },
  'media.showImage': { refs: ['imageRef'], text: 'Words under it' },
  'media.cutscene': { refs: ['videoRef', 'imageRef', 'soundRef'], text: 'Words' },
  'media.narration': { refs: [], text: 'Words to read aloud' },
};
/** The file travels inside the scenario, so a big one makes it hard to share. */
const MAX_FILE = 25_000_000;

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("That file couldn't be read."));
    r.readAsDataURL(file);
  });

/** What a media step shows or plays: something already in the scenario, a new file, or a link. */
export function MediaEditor({ sn, schemaDoc, onUpdate }: NodeEditorProps) {
  const { refs, text } = PARTS[sn.kind];
  const props = sn.props ?? {};
  // Only the part that changed: a large file is added a moment after it's chosen, when others may have changed too.
  const set = (key: string, value: string) => onUpdate({ [key]: value || undefined });
  return (
    <div style={section}>
      {refs.map((ref) => (
        <MediaPicker
          key={ref}
          {...REFS[ref]}
          value={props[ref] as string | undefined}
          files={
            (asObj(asObj(asObj(schemaDoc.library)?.resources)?.[REFS[ref].kind]) ?? {}) as Record<
              string,
              string
            >
          }
          onChange={(id) => set(ref, id)}
        />
      ))}
      {text && (
        <Field label={text}>
          <textarea
            value={(props.text as string | undefined) ?? ''}
            onChange={(e) => set('text', e.target.value)}
            rows={4}
            style={{ ...control, resize: 'vertical' }}
          />
        </Field>
      )}
    </div>
  );
}

export function MediaPicker({
  label,
  kind,
  accept,
  value,
  files,
  onChange,
}: {
  label: string;
  kind: ResourceKind;
  accept: string;
  value: string | undefined;
  files: Record<string, string>;
  onChange: (id: string) => void;
}) {
  const setResource = useCreatorStore((s) => s.setResource);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');

  const add = (name: string, uri: string) => {
    const base = slugify(name.replace(/\.[^.]+$/, '')) || kind.slice(0, -1);
    let id = base;
    for (let i = 2; files[id]; i++) id = `${base}-${i}`;
    setResource(kind, id, uri);
    onChange(id);
  };
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (kind !== 'images' && file.size > MAX_FILE)
      return setError(
        'That file is over 25 MB. Use a shorter one, or put it online and add a link.',
      );
    setBusy(true);
    try {
      add(
        file.name,
        kind === 'images'
          ? await resizeAndEncode(file, { maxW: 1600, maxH: 1600, capBytes: 600_000 })
          : await readFile(file),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "That file couldn't be added.");
    } finally {
      setBusy(false);
    }
  };
  const addLink = () => {
    setError('');
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      return setError('That isn’t a web address.');
    }
    if (url.protocol !== 'https:') return setError('The link must start with https://.');
    add(url.pathname.split('/').pop() ?? '', url.href);
    setLink('');
  };
  const uri = value && files[value];

  return (
    <div style={{ marginBottom: 12 }}>
      <Field label={label}>
        <Select
          value={value}
          empty="None"
          options={Object.keys(files).map((id) => [id, id])}
          onChange={onChange}
        />
      </Field>
      {uri && kind === 'images' && <img src={uri} alt="" style={preview} />}
      {uri && kind === 'videos' && <video src={uri} controls style={preview} />}
      {uri && kind === 'sounds' && <audio src={uri} controls style={{ width: '100%' }} />}
      {uri && (
        <button
          type="button"
          className="toolbar-btn"
          style={{ marginBottom: 8 }}
          title="Takes the file out of the scenario, for every step that uses it"
          onClick={() => {
            onChange('');
            setResource(kind, value, null);
          }}
        >
          Delete this file
        </button>
      )}
      <Field label={busy ? 'Adding…' : 'Add a file'}>
        <input
          type="file"
          accept={accept}
          disabled={busy}
          onChange={upload}
          style={{ fontSize: 11, width: '100%' }}
        />
      </Field>
      <div style={{ display: 'flex', gap: 4 }}>
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="…or a direct https:// link to one"
          aria-label={`Link to a ${label.toLowerCase()}`}
          style={control}
        />
        <button type="button" className="toolbar-btn" disabled={!link} onClick={addLink}>
          Add
        </button>
      </div>
      {error && (
        <div role="alert" style={{ color: 'var(--c-danger)', fontSize: 11, marginTop: 4 }}>
          {error}
        </div>
      )}
    </div>
  );
}

const preview = { width: '100%', maxHeight: 160, objectFit: 'contain', marginBottom: 6 } as const;
