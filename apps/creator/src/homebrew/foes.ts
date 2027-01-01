// The foes being made, kept in this browser. Their own database: the scenario library is shared with the
// Player, which can't play a foe.
import { checkHomebrewFoe, type HomebrewFoe } from '@udtc/adapters';

/** A foe being made. It may not pass the checks yet. */
export interface Draft {
  foe: HomebrewFoe;
  /** What the last exported file held, less its version, so an unchanged one keeps its version. */
  exported?: string;
}

let open: Promise<IDBDatabase> | undefined;
const db = () =>
  (open ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('udtc-homebrew', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('foes');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => {
      open = undefined;
      reject(r.error ?? new Error('no storage'));
    };
  }));
async function disk<T>(write: boolean, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await db()).transaction('foes', write ? 'readwrite' : 'readonly');
  const r = run(t.objectStore('foes'));
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve(r.result);
    t.onerror = t.onabort = () => reject(t.error ?? r.error ?? new Error('not saved'));
  });
}
export const allDrafts = () => disk<Draft[]>(false, (s) => s.getAll());
export const saveDraft = (d: Draft) => disk(true, (s) => s.put(d, d.foe.id));
export const deleteDraft = (id: string) => disk(true, (s) => s.delete(id));

export const newDraft = (): Draft => ({
  foe: {
    kind: 'foe',
    format: 1,
    id: crypto.randomUUID(),
    version: 1,
    basedOn: 'brigands',
    name: '',
    plural: '',
  },
});

const content = (foe: HomebrewFoe) => JSON.stringify({ ...foe, version: 0 });

/** The file to hand out, tidied, and the draft as it is afterwards. A changed foe gets the next version. */
export function forExport(d: Draft): { draft: Draft; file: HomebrewFoe; wrong: string[] } {
  const foe = { ...d.foe };
  for (const key of ['name', 'plural', 'author', 'credits'] as const) {
    const said = foe[key]?.trim();
    if (said || key === 'name' || key === 'plural') foe[key] = said ?? '';
    else delete foe[key];
  }
  if (d.exported !== undefined && d.exported !== content(foe)) foe.version += 1;
  return { draft: { foe, exported: content(foe) }, file: foe, wrong: checkHomebrewFoe(foe) };
}

export function download(foe: HomebrewFoe) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(foe)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${foe.plural.replace(/[\\/:*?"|]/g, '') || 'foe'}.foe.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A foe from a file someone exported, to work on here. */
export async function readFoeFile(file: File): Promise<Draft> {
  let foe: unknown;
  try {
    foe = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn’t a homebrew foe.');
  }
  const wrong = checkHomebrewFoe(foe);
  if (wrong.length) throw new Error(wrong.slice(0, 3).join(' '));
  return { foe: foe as HomebrewFoe, exported: content(foe as HomebrewFoe) };
}
