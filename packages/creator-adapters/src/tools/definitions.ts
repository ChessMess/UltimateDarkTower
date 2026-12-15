// Creator tool definitions, written once for every host: the MCP server registers them through the
// SDK's fromJsonSchema(), and the Creator's WebMCP layer (phase 3) registers the same objects.
// Plain JSON Schema, no zod. Host-only arguments (an inline `doc`, a `draftId`) are added by the
// host, which reads `doc` to know where the scenario comes from and passes it to `run`:
//   none: no scenario.  inline: the caller passes one (load).  draft: the current draft.
//   either: the draft or an inline doc (validate/simulate).
// `returnsDoc` tools return `{ doc, result }`: the host keeps `doc` as the draft (in the Creator,
// the live editor document) and reports only `result`.
import { autoplay, goldenFull, SIM_SEED, type AutoplayResult } from '@udtc/engine';
import { isSupportedSchemaVersion, scenarioSchema, CURRENT_SCHEMA_VERSION } from '@udtc/schema';
import { runScenarioValidation, type ValidationResultsL4 } from '../validate-scenario';
import { createResolver } from '../resolver';
import { getUDTReferenceLayer } from '../udt';
import { l4EngineCheck } from './l4';
import type { CoreDoc } from './doc';
import { editScenario, needsAutoLayout, withDungeonSync } from './edit';
import { getPointer, type PatchOp } from './json-patch';
import { scaffoldScenario, slugify, type ScaffoldInput } from './scaffold';

export type JsonSchema = Record<string, unknown>;

export interface ToolDefinition<Args = Record<string, unknown>, Out = unknown> {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
  doc: 'none' | 'inline' | 'draft' | 'either';
  returnsDoc?: boolean;
  run(args: Args, doc?: unknown): Out;
}

/** What a `returnsDoc` tool's run gives back. */
export interface DocResult<R> {
  doc: CoreDoc;
  result: R;
}

const layer = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, errors: { type: 'array', items: { type: 'string' } } },
  required: ['ok', 'errors'],
};

export const validateTool: ToolDefinition<Record<string, never>, ValidationResultsL4> = {
  name: 'creator_validate',
  title: 'Validate Scenario',
  description:
    'Validate a Return to Dark Tower scenario document with the same pipeline the Creator and ' +
    'Player use. l1 = JSON Schema, l2 = references (heroes, foes, locations, ids), l3 = graph ' +
    'structure, l4 = the engine accepts it. allOk true means the Player will load it. Fix the ' +
    'reported errors and validate again.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: {
    type: 'object',
    properties: { allOk: { type: 'boolean' }, l1: layer, l2: layer, l3: layer, l4: layer },
    required: ['allOk', 'l1', 'l2', 'l3', 'l4'],
  },
  annotations: { readOnlyHint: true },
  doc: 'either',
  run: (_args, doc) => runScenarioValidation(doc, { l4: (d) => l4EngineCheck(d) }),
};

export const simulateTool: ToolDefinition<
  { seed?: string; playerCount?: 1 | 2 | 3 | 4 },
  AutoplayResult
> = {
  name: 'creator_simulate',
  title: 'Simulate Scenario',
  description:
    "Play a scenario start to finish with default choices (the Creator's Simulate → Auto-run) " +
    'and report how it ended: won, lost or ended (a terminal state), fault (the engine threw; ' +
    'see fault), or capped (no ending within the step cap, usually a loop with no exit). ' +
    'Returns steps, the month/turn reached, the last log entries, and prompts: what the ' +
    'player was shown, in order (banners, reveals, and the choices the defaults answered; the ' +
    'first 50, promptCount is the total). Same seed and player ' +
    'count give the same run. Validate first: an invalid scenario faults.',
  inputSchema: {
    type: 'object',
    properties: {
      seed: { type: 'string', description: `Random seed. Default "${SIM_SEED}".` },
      playerCount: { type: 'integer', minimum: 1, maximum: 4, description: 'Default 1.' },
    },
    additionalProperties: false,
  },
  outputSchema: {
    type: 'object',
    properties: {
      outcome: { type: 'string' },
      reason: { type: ['string', 'null'] },
      steps: { type: 'integer' },
      month: { type: 'integer' },
      turn: { type: 'integer' },
      fault: { type: 'string' },
      log: { type: 'array', items: { type: 'object' } },
      prompts: { type: 'array', items: { type: 'object' } },
      promptCount: { type: 'integer' },
    },
    required: ['outcome', 'reason', 'steps', 'month', 'turn', 'log', 'prompts', 'promptCount'],
  },
  annotations: { readOnlyHint: true },
  doc: 'either',
  run: (args, doc) =>
    autoplay(doc, {
      seed: args.seed ?? SIM_SEED,
      playerCount: args.playerCount ?? 1,
      resolver: createResolver(),
    }),
};

const REFERENCE_KINDS = [
  'heroes',
  'foes',
  'adversaries',
  'allies',
  'locations',
  'nodeKinds',
] as const;
type ReferenceKind = (typeof REFERENCE_KINDS)[number];

const NODE_KINDS: string[] = (
  scenarioSchema as { $defs: { node: { properties: { kind: { enum: string[] } } } } }
).$defs.node.properties.kind.enum;

export const listReferenceTool: ToolDefinition<
  { kind: ReferenceKind },
  { kind: ReferenceKind; items: unknown[] }
> = {
  name: 'creator_list_reference',
  title: 'List Reference Data',
  description:
    'List the real ids a scenario may use, so references pass validation (l2 rejects invented ' +
    'ids). heroes/foes/adversaries give {id, name}; allies give names (setup.selections.allyId, ' +
    'case-insensitive); locations give board location names; nodeKinds gives every graph node ' +
    'kind the schema accepts (the node catalog, creator_get_doc "node-catalog", says what each does ' +
    'and which ones the engine runs).',
  inputSchema: {
    type: 'object',
    properties: { kind: { type: 'string', enum: [...REFERENCE_KINDS] } },
    required: ['kind'],
    additionalProperties: false,
  },
  outputSchema: {
    type: 'object',
    properties: { kind: { type: 'string' }, items: { type: 'array' } },
    required: ['kind', 'items'],
  },
  annotations: { readOnlyHint: true },
  doc: 'none',
  run: ({ kind }) => {
    const udt = getUDTReferenceLayer();
    const foes = (k: string) =>
      udt.allFoes
        .filter((f) => f.kind === k)
        .map((f) => ({ id: f.id, name: f.name, tier: f.tier, level: f.level }));
    const items: Record<ReferenceKind, () => unknown[]> = {
      heroes: () => udt.heroes.map((h) => ({ id: h.id, name: h.name })),
      foes: () => foes('foe'),
      adversaries: () => foes('adversary').map(({ id, name }) => ({ id, name })),
      allies: () => [...udt.allies],
      locations: () =>
        udt.boardLocations.map((l) => ({ name: l.name, terrain: l.terrain, kingdom: l.kingdom })),
      nodeKinds: () => [...NODE_KINDS],
    };
    return { kind, items: items[kind]() };
  },
};

const validation = { type: 'object', description: 'creator_validate output for the new draft.' };
const validate = (doc: unknown) => runScenarioValidation(doc, { l4: (d) => l4EngineCheck(d) });

export const newScenarioTool: ToolDefinition<
  Partial<ScaffoldInput> & { from?: 'scaffold' | 'example' },
  DocResult<ValidationResultsL4>
> = {
  name: 'creator_new_scenario',
  title: 'New Scenario',
  description:
    'Start a new scenario draft. from "scaffold" (default) builds the same minimal valid ' +
    "scenario as the Creator's New Scenario dialog, from the setup fields given (title is " +
    'required). from "example" copies the complete example scenario, to adapt. Returns the new ' +
    "draft's validation; edit it with creator_patch_scenario.",
  inputSchema: {
    type: 'object',
    properties: {
      from: { type: 'string', enum: ['scaffold', 'example'] },
      title: { type: 'string', minLength: 1 },
      designer: { type: 'string' },
      mode: { type: 'string', enum: ['coop', 'competitive'], description: 'Default coop.' },
      difficultyProfile: {
        type: 'string',
        enum: ['heroic', 'gritty'],
        description: 'Default heroic.',
      },
      skullSupply: { type: 'integer', minimum: 0, description: 'Default 24.' },
      monthEndMin: { type: 'integer', minimum: 1, description: 'Default 3.' },
      monthEndMax: { type: 'integer', minimum: 1, description: 'Default 6.' },
      adversaryId: { type: 'string', description: 'From creator_list_reference adversaries.' },
      tier1FoeId: { type: 'string' },
      tier2FoeId: { type: 'string' },
      tier3FoeId: { type: 'string' },
      allyId: { type: 'string' },
      mainGoalTitle: { type: 'string' },
    },
    additionalProperties: false,
  },
  outputSchema: validation,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  doc: 'none',
  returnsDoc: true,
  run: ({ from = 'scaffold', ...input }) => {
    let doc: CoreDoc;
    if (from === 'example') {
      doc = withDungeonSync(structuredClone(goldenFull) as CoreDoc);
    } else {
      if (!input.title?.trim()) throw new Error('title is required when from is "scaffold"');
      doc = scaffoldScenario({
        designer: '',
        mode: 'coop',
        difficultyProfile: 'heroic',
        skullSupply: 24,
        monthEndMin: 3,
        monthEndMax: 6,
        ...input,
        title: input.title.trim(),
      });
    }
    return { doc, result: validate(doc) };
  },
};

export const loadScenarioTool: ToolDefinition<
  Record<string, never>,
  DocResult<ValidationResultsL4>
> = {
  name: 'creator_load_scenario',
  title: 'Load Scenario',
  description:
    'Start a draft from an existing scenario document (for example one exported from the ' +
    `Creator). Only schemaVersion ${CURRENT_SCHEMA_VERSION} is accepted, like the Creator. ` +
    "Returns the draft's validation.",
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: validation,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  doc: 'inline',
  returnsDoc: true,
  run: (_args, doc) => {
    const version = (doc as { schemaVersion?: unknown } | null)?.schemaVersion;
    if (typeof version !== 'string' || !isSupportedSchemaVersion(version)) {
      throw new Error(
        `schemaVersion ${JSON.stringify(version)} is not supported; this server reads ${CURRENT_SCHEMA_VERSION}`,
      );
    }
    return { doc: doc as CoreDoc, result: validate(doc) };
  },
};

export const getScenarioTool: ToolDefinition<
  { pointer?: string },
  { pointer: string; value: unknown }
> = {
  name: 'creator_get_scenario',
  title: 'Get Scenario',
  description:
    'Read the draft, or one part of it by JSON Pointer (RFC 6901), e.g. "/setup", ' +
    '"/graph/nodes", "/graph/nodes/3". Omit pointer for the whole document. Read only the ' +
    'part you need: whole scenarios are large.',
  inputSchema: {
    type: 'object',
    properties: { pointer: { type: 'string', description: 'Default "" (whole document).' } },
    additionalProperties: false,
  },
  outputSchema: {
    type: 'object',
    properties: { pointer: { type: 'string' }, value: {} },
    required: ['pointer'],
  },
  annotations: { readOnlyHint: true },
  doc: 'draft',
  run: ({ pointer = '' }, doc) => ({ pointer, value: getPointer(doc, pointer) }),
};

export const patchScenarioTool: ToolDefinition<
  { ops: PatchOp[] },
  DocResult<ValidationResultsL4 & { needsAutoLayout: boolean }>
> = {
  name: 'creator_patch_scenario',
  title: 'Patch Scenario',
  description:
    'Edit the draft with JSON Patch (RFC 6902): add, remove, replace, move, copy, test. All ' +
    'ops apply or none do; a failing op is named in the error and the draft is unchanged. ' +
    'Afterwards dungeon room nodes are re-derived from library.dungeons, as the Creator does. ' +
    'Returns the new validation, so fix errors in the next patch. Append to arrays with ' +
    '"/graph/nodes/-". Nodes without an entry in /meta/layout/positions make the Creator ' +
    're-lay out the whole graph on import (needsAutoLayout); add {x, y} positions near the ' +
    'neighbouring nodes to keep an existing layout.',
  inputSchema: {
    type: 'object',
    properties: {
      ops: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          properties: {
            op: { type: 'string', enum: ['add', 'remove', 'replace', 'move', 'copy', 'test'] },
            path: { type: 'string' },
            from: { type: 'string' },
            value: {},
          },
          required: ['op', 'path'],
        },
      },
    },
    required: ['ops'],
    additionalProperties: false,
  },
  outputSchema: validation,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  doc: 'draft',
  returnsDoc: true,
  run: ({ ops }, doc) => {
    const next = editScenario(doc as CoreDoc, ops);
    return {
      doc: next,
      result: { ...validate(next), needsAutoLayout: needsAutoLayout(next) },
    };
  },
};

export const exportScenarioTool: ToolDefinition<
  Record<string, never>,
  { filename: string; doc: unknown }
> = {
  name: 'creator_export_scenario',
  title: 'Export Scenario',
  description:
    'Return the finished draft as the JSON the Creator imports, with a suggested filename. ' +
    "Refused until creator_validate reports allOk, like the Creator's Export. Save the JSON " +
    'to a .json file, then open it with Import in the Creator (or load it in the Player).',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: {
    type: 'object',
    properties: { filename: { type: 'string' }, doc: { type: 'object' } },
    required: ['filename', 'doc'],
  },
  annotations: { readOnlyHint: true },
  doc: 'draft',
  run: (_args, doc) => {
    const v = validate(doc);
    if (!v.allOk) {
      const errors = (['l1', 'l2', 'l3', 'l4'] as const).flatMap((k) =>
        v[k].errors.map((e) => `${k}: ${e}`),
      );
      throw new Error(`Not exported: the draft does not validate.\n${errors.join('\n')}`);
    }
    const title = String((doc as CoreDoc).meta.title ?? 'scenario');
    return { filename: `${slugify(title) || 'scenario'}.json`, doc };
  },
};

export const creatorTools = [
  validateTool,
  simulateTool,
  listReferenceTool,
  newScenarioTool,
  loadScenarioTool,
  getScenarioTool,
  patchScenarioTool,
  exportScenarioTool,
];
