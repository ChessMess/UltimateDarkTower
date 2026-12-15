// The schema-version guard lives in @udtc/schema so the Creator, Player and MCP server share one
// constant. `store.loadScenario` uses `isSupportedSchemaVersion` to refuse stale documents before
// touching any state (see apps/creator/CLAUDE.md, "Schema-version guard on load").
export { CURRENT_SCHEMA_VERSION, isSupportedSchemaVersion } from '@udtc/schema';
