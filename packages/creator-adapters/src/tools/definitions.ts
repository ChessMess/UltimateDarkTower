// Creator tool definitions, written once for every host: the MCP server registers them through the
// SDK's fromJsonSchema(), and the Creator's WebMCP layer (phase 3) registers the same objects.
// Plain JSON Schema, no zod. Host-only arguments (the inline `doc`, later `draftId`) are added by
// the host: `takesDoc` says the tool needs a scenario, and `run` receives it as its second argument.
import { autoplay, SIM_SEED, type AutoplayResult } from '@udtc/engine';
import { scenarioSchema } from '@udtc/schema';
import { runScenarioValidation, type ValidationResultsL4 } from '../validate-scenario';
import { createResolver } from '../resolver';
import { getUDTReferenceLayer } from '../udt';
import { l4EngineCheck } from './l4';

export type JsonSchema = Record<string, unknown>;

export interface ToolDefinition<Args = Record<string, unknown>, Out = unknown> {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
  takesDoc: boolean;
  run(args: Args, doc?: unknown): Out;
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
  takesDoc: true,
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
    'Returns steps, the month/turn reached and the last log entries. Same seed and player ' +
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
    },
    required: ['outcome', 'reason', 'steps', 'month', 'turn', 'log'],
  },
  annotations: { readOnlyHint: true },
  takesDoc: true,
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
  takesDoc: false,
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

export const creatorTools = [validateTool, simulateTool, listReferenceTool];
