// Structural scenario-document types for the shared tool core. Deliberately looser than the
// Creator's `ScenarioDoc` (node `kind` is a plain string here, not the Creator's `NodeKind` union):
// the core is pure data-in/data-out, and the Creator's own types stay the canonical node catalog.
// Functions that hand nodes back are generic over the node type, so Creator callers get their
// `SchemaNode`s back unchanged.

export interface CoreNode {
  id: string;
  kind: string;
  label?: string;
  props?: Record<string, unknown>;
  wires?: Record<string, string[]>;
}

export interface CoreDoc<N extends CoreNode = CoreNode> {
  schemaVersion: string;
  meta: {
    layout?: { positions?: Record<string, { x: number; y: number }> };
    [key: string]: unknown;
  };
  setup: Record<string, unknown>;
  library?: Record<string, unknown>;
  graph: { entry: string; nodes: N[] };
}
