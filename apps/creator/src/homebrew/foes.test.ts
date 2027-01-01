import { expect, test } from 'vitest';
import { forExport, newDraft } from './foes';

test('a version goes up only when an exported foe has changed', () => {
  const start = newDraft();
  expect(forExport(start).wrong).toHaveLength(2); // both names
  const named = { foe: { ...start.foe, name: ' Bog Hag ', plural: 'Bog Hags', author: ' ' } };
  const first = forExport(named);
  expect(first).toMatchObject({ wrong: [], file: { name: 'Bog Hag', version: 1 } });
  expect(first.file).not.toHaveProperty('author');
  const again = forExport(first.draft);
  expect(again.file.version).toBe(1);
  const changed = forExport({ ...again.draft, foe: { ...again.draft.foe, plural: 'Hags' } });
  expect(changed.file.version).toBe(2);
  expect(forExport(changed.draft).file.version).toBe(2);
});
