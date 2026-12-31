/**
 * Board data aggregate — game board geometry (locations/groupings), layout anchors +
 * image metadata, the app's map cut into its locations, and the movement-adjacency graph with BFS helpers. The four modules
 * export disjoint names, so this barrel is safe to flatten.
 */
export * from './gameBoard';
export * from './boardAnchors';
export * from './boardAdjacency';
export * from './boardMap';
