import { expect, it } from 'vitest';
import { MARKER_GROUPS, markerImage, markerLabel, markerName } from './markers';

it('has a picture for every marker, and leaves strangers to the board', () => {
  const ids = MARKER_GROUPS.flatMap((g) => g.markers.map((m) => m.id));
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(markerImage(id), id).toBeTruthy();
  expect(decodeURIComponent(markerImage('siege-tree')!)).toContain('>ST</text>');
  expect(markerLabel('siege-tree')).toBe('Siege tree');
  expect(markerLabel('wasteland')).toBeNull();
  expect(markerImage('made-up')).toBeNull();
  expect(markerName('made-up')).toBe('made-up');
});
