// Scenario drafts: application state, kept at module scope because HTTP builds a new McpServer per
// request. The spec's state-handle rules: a draftId is high-entropy (UUIDv4), never treated as
// authentication, and has a bounded lifetime.
// ponytail: in-memory, lost on restart and readable by any local client that knows an id; back
// with files if drafts need to outlive the process. Worst case memory: 20 drafts × the 8 MiB
// HTTP request limit ≈ 160 MiB.
import { randomUUID } from 'node:crypto';

export const MAX_DRAFTS = 20;
export const DRAFT_IDLE_MS = 2 * 60 * 60 * 1000;
export const DRAFT_POLICY =
  'Drafts live in server memory: they expire after 2 hours unused, at most 20 are kept (the ' +
  'least recently used goes first), and a server restart loses them. Export to keep one.';

interface Entry {
  doc: unknown;
  touched: number;
}

// Map iteration order is insertion order; re-inserting on every touch makes the first key the
// least recently used.
const drafts = new Map<string, Entry>();

function sweep(now: number): void {
  for (const [id, e] of drafts) if (now - e.touched > DRAFT_IDLE_MS) drafts.delete(id);
}

export function createDraft(doc: unknown, now = Date.now()): string {
  sweep(now);
  while (drafts.size >= MAX_DRAFTS) drafts.delete(drafts.keys().next().value!);
  const id = randomUUID();
  drafts.set(id, { doc, touched: now });
  return id;
}

export function getDraft(id: string, now = Date.now()): unknown {
  sweep(now);
  const e = drafts.get(id);
  if (!e) {
    throw new Error(
      `No draft "${id}": it expired, was evicted, or the server restarted. Start again with ` +
        'creator_new_scenario or creator_load_scenario.',
    );
  }
  drafts.delete(id);
  drafts.set(id, { doc: e.doc, touched: now });
  return e.doc;
}

export function updateDraft(id: string, doc: unknown, now = Date.now()): void {
  getDraft(id, now);
  drafts.set(id, { doc, touched: now });
}

/** Test hook. */
export function clearDrafts(): void {
  drafts.clear();
}
