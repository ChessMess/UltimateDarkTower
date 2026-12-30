import { EXPEDITION_BOARDS, EXPEDITION_BOARD_BY_ID } from '../src/expeditionBoards';
import { EXPEDITIONS, PATH_TOKENS } from '../src/expeditions';
import { EXPANSION_PIECE_BY_ID } from '../src/expansionPieces';

test('there is a board for each expedition', () => {
  expect(EXPEDITION_BOARDS.map((b) => b.id)).toEqual(EXPEDITIONS.map((e) => e.id));
});

describe.each(EXPEDITIONS.map((e) => e.id))('%s', (id) => {
  const { spaces, paths } = EXPEDITION_BOARD_BY_ID[id];

  test('has a space for every token in the box', () => {
    const count = (kind: string) => spaces.filter((s) => s.kind === kind).length;
    const pathTokens = PATH_TOKENS.filter((t) => t.expedition === id);
    expect(count('start')).toBe(1);
    expect(count('major')).toBe(EXPANSION_PIECE_BY_ID['major-reward-token'].count);
    expect(count('minor')).toBe(EXPANSION_PIECE_BY_ID['minor-reward-token'].count);
    expect(count('site')).toBe(6);
    expect(count('path')).toBe(pathTokens.reduce((n, t) => n + t.count, 0));
  });

  test('spaces are unique, on the picture, and priced only where a cost is printed', () => {
    expect(new Set(spaces.map((s) => s.id)).size).toBe(spaces.length);
    for (const s of spaces) {
      for (const v of s.at) expect(v > 0 && v < 1).toBe(true);
      expect(s.cost !== undefined && s.amount! > 0).toBe(s.kind === 'cost');
    }
  });

  test('paths join two known spaces, once each', () => {
    const ids = new Set(spaces.map((s) => s.id));
    for (const [a, b] of paths) expect(ids.has(a) && ids.has(b) && a !== b).toBe(true);
    expect(new Set(paths.map(([a, b]) => [a, b].sort().join())).size).toBe(paths.length);
  });

  test('every space can be reached from the start, and left for it', () => {
    const reach = (steps: (readonly [string, string])[]) => {
      const seen = new Set(['start']);
      for (const at of seen) for (const [a, b] of steps) if (a === at) seen.add(b);
      return seen.size;
    };
    const steps = paths.flatMap(([a, b, oneWay]) =>
      oneWay ? [[a, b] as const] : [[a, b] as const, [b, a] as const],
    );
    expect(reach(steps)).toBe(spaces.length);
    expect(reach(steps.map(([a, b]) => [b, a] as const))).toBe(spaces.length);
  });
});
