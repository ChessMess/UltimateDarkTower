// One edit pipeline for every host: JSON Patch, then re-sync the subflow-gated dungeon.room nodes
// and merge their positions into meta.layout. The same sequence as the Creator's commitDungeons, so
// an edit made by the MCP server or by a WebMCP agent leaves the document the Creator would.
import type { CoreDoc, CoreNode } from './doc';
import { dungeonsOf, syncDungeonNodes } from './dungeon-sync';
import { applyPatch, type PatchOp } from './json-patch';

/** Re-derive dungeon room nodes from library.dungeons. A doc with no graph is returned as-is. */
export function withDungeonSync<N extends CoreNode>(doc: CoreDoc<N>): CoreDoc<N> {
  if (!Array.isArray(doc?.graph?.nodes)) return doc;
  const { nodes, positions } = syncDungeonNodes(doc, dungeonsOf(doc));
  return {
    ...doc,
    meta: {
      ...doc.meta,
      layout: {
        ...doc.meta?.layout,
        positions: { ...(doc.meta?.layout?.positions ?? {}), ...positions },
      },
    },
    graph: { ...doc.graph, nodes },
  };
}

/** Apply `ops` atomically (throws PatchError, `doc` untouched), then dungeon-sync. */
export function editScenario<N extends CoreNode>(doc: CoreDoc<N>, ops: PatchOp[]): CoreDoc<N> {
  return withDungeonSync(applyPatch(doc, ops));
}

/** True when some graph node has no layout position: the Creator then auto-lays out on import. */
export function needsAutoLayout(doc: Partial<Pick<CoreDoc, 'meta' | 'graph'>>): boolean {
  const positions = doc.meta?.layout?.positions ?? {};
  const nodes = Array.isArray(doc.graph?.nodes) ? doc.graph.nodes : [];
  return nodes.some((n) => !(n.id in positions));
}
