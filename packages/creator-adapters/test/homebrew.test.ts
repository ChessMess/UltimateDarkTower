import { expect, test } from 'vitest';
import { articleOf, checkHomebrewFoe, homebrewLabel, type HomebrewFoe } from '../src/homebrew';
import { getUDTReferenceLayer } from '../src/udt';

const png = 'data:image/png;base64,iVBORw0KGgo=';
const hags: HomebrewFoe = {
  kind: 'foe',
  format: 1,
  id: 'bog-hags-0001',
  version: 1,
  basedOn: 'widowmade-spiders',
  name: 'Bog Hag',
  plural: 'Bog Hags',
};

test('a reskin of every official foe passes, with and without the optional parts', () => {
  const sound = Object.keys(getUDTReferenceLayer().audioLibrary)[0]!;
  for (const { id, name } of getUDTReferenceLayer().foes) {
    expect(checkHomebrewFoe({ ...hags, basedOn: id })).toEqual([]);
    expect(homebrewLabel({ basedOn: id }).says).toBe(`Plays exactly like ${name}`);
  }
  const full = { ...hags, article: 'an', author: 'A', credits: 'One\nTwo', sound };
  expect(checkHomebrewFoe({ ...full, picture: png, cutout: png, cardBack: png })).toEqual([]);
});

test('anything that could break a game or mislead a player is refused', () => {
  const bad: [object, RegExp][] = [
    [{ strikes: ['You win'] }, /“strikes” isn’t part/],
    [{ format: 2 }, /version 2/],
    [{ kind: 'scenario' }, /isn’t a homebrew foe/],
    [{ basedOn: 'ashstrider' }, /official foe/],
    [{ basedOn: 'constructor' }, /official foe/],
    [{ name: '' }, /one is missing/],
    [{ plural: 'x'.repeat(25) }, /over 24/],
    [{ name: 'Hag$&' }, /can’t have/],
    [{ name: '<b>Hag' }, /can’t have/],
    [{ name: 'Bog\nHag' }, /can’t have/],
    [{ name: '\u200b' }, /can’t have/],
    [{ author: 'A\u202eB' }, /can’t have/],
    [{ picture: 'https://example.com/a.png' }, /inside the file/],
    [{ picture: 'data:image/svg+xml;base64,AAAA' }, /inside the file/],
    [{ picture: `${png}") , url("x` }, /inside the file/],
    [{ cutout: `data:image/png;base64,${'A'.repeat(3_000_000)}` }, /too large/],
    [{ sound: 'toString' }, /tower’s/],
    [{ version: 0 }, /version/],
    [{ id: '../x' }, /ID/],
  ];
  for (const [part, says] of bad)
    expect(checkHomebrewFoe({ ...hags, ...part }).join(), says.source).toMatch(says);
  for (const not of [null, 1, 'foe', []]) expect(checkHomebrewFoe(not)).toHaveLength(1);
});

test('a or an', () => {
  expect(articleOf({ name: 'Ogre' })).toBe('an');
  expect(articleOf({ name: 'Unicorn', article: 'a' })).toBe('a');
});
