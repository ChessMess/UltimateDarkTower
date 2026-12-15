import { describe, expect, it } from 'vitest';
import { needsAutoLayout } from '@udtc/adapters/tools';
import { SAMPLE_SCENARIO } from './sampleScenario';
import { flowToSchema, schemaToFlow } from './serializer';
import type { ScenarioDoc } from '../types';

// Import and library-open lay out the whole graph when any node lacks a position
// (needsAutoLayout). That must never fire on a document the Creator saved itself, or opening a
// saved scenario would silently replace the author's layout. Every save/export path flushes
// through flowToSchema, so this pins that flowToSchema positions every node — groups, comments
// and dungeon rooms included.
describe('needsAutoLayout on Creator-saved documents', () => {
  it('is false after a save round-trip of the sample scenario', () => {
    const { nodes, edges } = schemaToFlow(SAMPLE_SCENARIO);
    const saved = flowToSchema(nodes, edges, SAMPLE_SCENARIO);
    expect(saved.graph.nodes.some((n) => n.kind === 'util.group')).toBe(true);
    expect(needsAutoLayout(saved)).toBe(false);
  });

  it('is true for an imported document with one unpositioned node', () => {
    const { nodes, edges } = schemaToFlow(SAMPLE_SCENARIO);
    const saved = flowToSchema(nodes, edges, SAMPLE_SCENARIO);
    const withNew: ScenarioDoc = {
      ...saved,
      graph: {
        ...saved.graph,
        nodes: [...saved.graph.nodes, { id: 'n-new', kind: 'action.banner' }],
      },
    };
    expect(needsAutoLayout(withNew)).toBe(true);
  });
});
