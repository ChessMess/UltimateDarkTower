// One edit pipeline for every host: JSON Patch, then re-sync the subflow-gated dungeon.room nodes
// and merge their positions into meta.layout. The same sequence as the Creator's commitDungeons, so
// an edit made by the MCP server or by a WebMCP agent leaves the document the Creator would.
import type { CoreDoc, CoreNode } from './doc';
import { dungeonsOf, syncDungeonNodes } from './dungeon-sync';
import { applyPatch, type PatchOp } from './json-patch';

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Re-derive dungeon room nodes from library.dungeons. A doc too malformed to sync (no graph, no
 * meta, a non-object node) is returned as-is, so validation reports the problem instead of a
 * TypeError from the sync.
 */
export function withDungeonSync<N extends CoreNode>(doc: CoreDoc<N>): CoreDoc<N> {
  if (!Array.isArray(doc?.graph?.nodes) || !isObject(doc.meta)) return doc;
  if (!doc.graph.nodes.every(isObject)) return doc;
  let synced: ReturnType<typeof syncDungeonNodes<N>>;
  try {
    synced = syncDungeonNodes(doc, dungeonsOf(doc));
  } catch {
    return doc; // malformed library.dungeons: leave it for validation (l1/l2) to report
  }
  const { nodes, positions } = synced;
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
  const raw: unknown = doc.meta?.layout?.positions;
  const positions = isObject(raw) ? raw : {};
  const nodes: unknown[] = Array.isArray(doc.graph?.nodes) ? doc.graph.nodes : [];
  return nodes.some((n) => !isObject(n) || !Object.hasOwn(positions, String(n.id)));
}
