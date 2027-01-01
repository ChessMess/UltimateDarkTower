import { describe, expect, it } from 'vitest';
import { scaffoldScenario } from '../utils/scaffold';
import type { ScenarioDoc } from '../types';
import { useCreatorStore } from './index';

const store = () => useCreatorStore.getState();
const ids = () => store().schemaDoc!.graph.nodes.map((n) => n.id);

describe('a step added by hand', () => {
  it('has an id the schema takes, and never one that is there already', () => {
    const doc = scaffoldScenario({
      title: 'Steps',
      designer: 'Test',
      mode: 'coop',
      difficultyProfile: 'heroic',
      skullSupply: 30,
      monthEndMin: 5,
      monthEndMax: 8,
    }) as ScenarioDoc;
    store().loadScenario(doc);
    store().addNode('media.showImage', { x: 0, y: 0 });
    expect(ids().at(-1)).toMatch(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/);
    // as after a reload
    store().loadScenario(structuredClone(store().schemaDoc!));
    store().addNode('media.showImage', { x: 0, y: 0 });
    expect(new Set(ids()).size).toBe(ids().length);
    expect(store().selectedNodeId).toBe(ids().at(-1));
  });

  it('keeps the settings that did not change, and drops one that was cleared', () => {
    const id = ids().at(-1)!;
    const props = () => store().schemaDoc!.graph.nodes.find((n) => n.id === id)!.props;
    store().updateNodeProps(id, { imageRef: 'a' });
    store().updateNodeProps(id, { text: 'b' });
    expect(props()).toEqual({ imageRef: 'a', text: 'b' });
    store().updateNodeProps(id, { imageRef: undefined });
    expect(Object.keys(props()!)).toEqual(['text']);
  });
});
