import { beforeEach, expect, it } from 'vitest';
import { validateL1 } from '@udtc/schema';
import { useCreatorStore } from './index';
import { scaffoldScenario } from '../utils/scaffold';

const store = () => useCreatorStore.getState();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const library = () => store().schemaDoc!.library as any;

beforeEach(() => {
  store().loadScenario(
    scaffoldScenario({
      title: 'Story',
      designer: 'Test',
      mode: 'coop',
      difficultyProfile: 'heroic',
      skullSupply: 30,
      monthEndMin: 5,
      monthEndMax: 8,
    }),
    false,
  );
  store().updateSetupSelections({ adversaryId: 'ashstrider' });
  store().updateMainGoal('Still the bell');
});

it('writes a page for a quest and for the adversary, in the shape the format wants', () => {
  store().updateStoryPage({ quest: 'still-the-bell' }, { text: 'Silence.' });
  store().updateStoryPage({ adversary: 'defeat' }, { text: 'You are not tired.' });
  expect(library().quests['still-the-bell']).toMatchObject({
    name: 'Still the bell',
    isMainGoal: true,
    scene: { text: 'Silence.' },
  });
  expect(library().adversary).toEqual({
    foeId: 'ashstrider',
    defeat: { text: 'You are not tired.' },
  });
  expect(validateL1(store().schemaDoc).errors ?? []).toEqual([]);
});

it('changes only what it is given, and takes out a page with nothing on it', () => {
  const page = { adversary: 'arrival' } as const;
  store().updateStoryPage(page, { soundRef: 'toll' });
  expect(library().adversary.arrival).toEqual({ text: '', soundRef: 'toll' });
  store().updateStoryPage(page, { text: 'He comes.' });
  store().updateStoryPage(page, { soundRef: '' });
  expect(library().adversary.arrival).toEqual({ text: 'He comes.' });
  store().updateStoryPage(page, { text: ' ' });
  expect(library().adversary).not.toHaveProperty('arrival');
});

it('keeps the pages when another adversary takes the part', () => {
  store().updateStoryPage({ adversary: 'epilogue' }, { text: 'Morning.' });
  store().updateSetupSelections({ adversaryId: 'gaze-eternal' });
  expect(library().adversary).toEqual({ foeId: 'gaze-eternal', epilogue: { text: 'Morning.' } });
});
