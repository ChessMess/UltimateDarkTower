import { expect, it } from 'vitest';
import { aboutMarkdown, figuresOf, validateRefs } from '../src';

const doc = {
  meta: {
    title: 'A *Test*',
    designer: { name: 'Ann', links: [{ url: 'javascript:alert(1)' }] },
    about: { players: '1', notes: '## Tips\n\n- Run.' },
    credits: [{ title: 'Old [map]', by: 'Bo', url: 'https://example.com/a_(1)' }],
  },
  setup: { selections: { adversaryId: 'ashstrider', foes: { tier1: 'brigands', tier2: null } } },
  library: {
    foes: { 'frost-trolls': { name: 'Moss Troll', plural: 'Moss Trolls' } },
    adversary: { foeId: 'ashstrider' },
  },
  graph: { nodes: [{ props: { effects: [{ op: 'foe.spawn', foeId: 'dragons' }] } }] },
};

it('lists each foe once, with the figure that stands for it', () => {
  expect(figuresOf(doc)).toEqual([
    { name: 'Brigands', figure: 'Brigands' },
    { name: 'Moss Trolls', figure: 'Frost Trolls' },
    { name: 'Dragons', figure: 'Dragons' },
    { name: 'Ashstrider', figure: 'Ashstrider' },
  ]);
});

it('writes the page as Markdown, and links only to web pages', () => {
  const md = aboutMarkdown(doc);
  expect(md).toContain('# A \\*Test\\*\n\nBy Ann\n\n- **Players:** 1');
  expect(md).toContain('- Frost Trolls, as **Moss Trolls**');
  expect(md).toContain('\n## Tips\n\n- Run.\n');
  expect(md).toContain('- [Old \\[map\\]](https://example.com/a_%281%29), Bo');
  expect(md).not.toContain('javascript');
});

it('refuses pictures that are not in the file', () => {
  const wrong = validateRefs({
    meta: { about: { coverRef: 'gone' } },
    library: { foes: { brigands: { artRef: 'lost' } } },
  }).errors.join();
  expect(wrong).toContain("coverRef 'gone'");
  expect(wrong).toContain("library.foes.brigands.artRef 'lost'");
});

it('refuses story pages with pictures or sounds that are not in the file', () => {
  const wrong = validateRefs({
    library: {
      adversary: {
        arrival: { text: 'a', artRef: 'lost' },
        defeat: { text: 'b', soundRef: 'quiet' },
      },
      quests: { q: { scene: { text: 'c', soundRef: 'gone' } } },
    },
  }).errors.join();
  expect(wrong).toContain("library.adversary.arrival.artRef 'lost'");
  expect(wrong).toContain("library.adversary.defeat.soundRef 'quiet'");
  expect(wrong).toContain("library.quests.q.scene.soundRef 'gone'");
});
