import { expect, it } from 'vitest';
import { BoardStateController } from 'ultimatedarktowerboard';
import { ManualBoardSource } from '@/sources/ManualBoardSource';
import { createDefaultConfig, takeTreasure, TREASURE_PRICE } from '@/session';
import { useGameStore } from '@/state/gameStore';
import { allCommands } from './commands';

const s = () => useGameStore.getState();

it('says each move once, even for two of a kind on one space', () => {
  s().registerBoard(new ManualBoardSource(new BoardStateController()), {} as never, {} as never);
  s().newGame(createDefaultConfig());
  s().addFoe('brigands', 'Big Sister');
  s().addFoe('brigands', 'Big Sister');
  s().addFoe('brigands', 'Little Sister');
  expect(Object.values(s().boardState!.tokens).filter((t) => t.typeId === 'foe')).toHaveLength(3);
  const said = allCommands().map((c) => c.label);
  expect(said).toContain('Move Brigands from Big Sister to Little Sister');
  expect(said.filter((l, i) => said.indexOf(l) !== i)).toEqual([]);
});

it('sells a treasure only to a hero who can pay', () => {
  s().newGame({
    ...createDefaultConfig(),
    heroes: [{ heroId: 'spymaster', homeKingdom: 'south' }],
  });
  const game = s().session;
  const [{ heroId }] = game.playerBoards;
  const [card] = game.decks.treasures.market;
  const rich = { ...game, playerBoards: game.playerBoards.map((b) => ({ ...b, spirit: 3 })) };
  const poor = { ...game, playerBoards: game.playerBoards.map((b) => ({ ...b, spirit: 1 })) };
  expect(takeTreasure(poor, heroId, card, TREASURE_PRICE)).toBe(poor);
  expect(takeTreasure(rich, heroId, card, TREASURE_PRICE).playerBoards[0]).toMatchObject({
    spirit: 1,
    treasures: [card],
  });
});
