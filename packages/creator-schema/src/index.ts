export { validateL1 } from './validate';
export type { ValidationResult } from './validate';
export type { ValidScenario } from './types';
import scenarioSchemaJson from './scenario.schema.json';
export const scenarioSchema = scenarioSchemaJson as Record<string, unknown>;

// The schema version the Creator, Player and MCP server read and write. The schema itself only
// constrains `schemaVersion` to a semver pattern, so this constant is the single source of truth.
//
// 0.5.0 is the first non-backward-compatible bump in the schema's history (`$defs/boardDef.anchors`
// removed for `spots`), so there is no migration path: a document stamped with anything else is
// refused outright rather than half-loaded.
export const CURRENT_SCHEMA_VERSION = '0.5.0';

/** True when `version` is exactly the version this build reads. No forward- or backward-compat. */
export function isSupportedSchemaVersion(version: unknown): boolean {
  return version === CURRENT_SCHEMA_VERSION;
}
