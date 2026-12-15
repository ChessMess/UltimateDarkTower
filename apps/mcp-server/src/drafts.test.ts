import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDrafts,
  createDraft,
  DRAFT_IDLE_MS,
  getDraft,
  MAX_DRAFTS,
  updateDraft,
} from './drafts.js';

describe('draft store', () => {
  beforeEach(clearDrafts);

  it('expires a draft after the idle window, and a read keeps it alive', () => {
    const id = createDraft({ a: 1 }, 0);
    expect(getDraft(id, DRAFT_IDLE_MS - 1)).toEqual({ a: 1 });
    expect(getDraft(id, 2 * DRAFT_IDLE_MS - 2)).toEqual({ a: 1 });
    expect(() => getDraft(id, 3 * DRAFT_IDLE_MS)).toThrow(/expired/);
  });

  it('evicts the least recently used draft past the cap', () => {
    const ids = Array.from({ length: MAX_DRAFTS }, (_, i) => createDraft(i, i));
    getDraft(ids[0], 100); // touch the oldest: ids[1] becomes least recently used
    createDraft('new', 101);
    expect(getDraft(ids[0], 102)).toBe(0);
    expect(() => getDraft(ids[1], 102)).toThrow();
  });

  it('update replaces the doc and refuses an unknown id', () => {
    const id = createDraft('old', 0);
    updateDraft(id, 'new', 1);
    expect(getDraft(id, 2)).toBe('new');
    expect(() => updateDraft('nope', 'x', 3)).toThrow();
  });
});
