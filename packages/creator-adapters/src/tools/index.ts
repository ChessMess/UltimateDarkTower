// @udtc/adapters/tools — the shared, host-agnostic core behind the MCP server's creator tools and
// the Creator's WebMCP tools. Pure functions over a scenario document: no React, no MCP SDK, and
// no three.js (don't re-export display/board here; the MCP server bundles this entry point).
export type { CoreDoc, CoreNode } from './doc';
export { scaffoldScenario, slugify, UDT_PIN, GAME_DATA_PIN } from './scaffold';
export type { ScaffoldInput } from './scaffold';
export {
  syncDungeonNodes,
  referencedDungeonIds,
  roomNodeId,
  dungeonGroupId,
  dungeonsOf,
  computeGraphBounds,
  DIRS,
  DELTA,
  BASE_X,
  BASE_Y,
} from './dungeon-sync';
export type { Dir, SyncDungeon, GraphBounds } from './dungeon-sync';
export { applyPatch, getPointer, PatchError } from './json-patch';
export type { PatchOp } from './json-patch';
export { l4EngineCheck, PLAYER_SEED } from './l4';

// Validation and reference data, re-exported so a host needs only this entry point.
export { runScenarioValidation } from '../validate-scenario';
export type { LayerResult, ValidationResults, ValidationResultsL4 } from '../validate-scenario';
export { createResolver } from '../resolver';
export { getUDTReferenceLayer } from '../udt';
export {
  creatorTools,
  validateTool,
  simulateTool,
  listReferenceTool,
  newScenarioTool,
  loadScenarioTool,
  getScenarioTool,
  patchScenarioTool,
  exportScenarioTool,
} from './definitions';
export type { ToolDefinition, JsonSchema, DocResult } from './definitions';
export { editScenario, withDungeonSync, needsAutoLayout } from './edit';
