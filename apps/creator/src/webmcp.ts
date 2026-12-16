// WebMCP: lets a browser agent author the open scenario through the same creator_* tool definitions
// the MCP server registers (@udtc/adapters/tools). In the tab, "the draft" is the live editor
// document: there is no draftId, edits land on the canvas, and each agent edit is one undo step.
// Spec: https://webmachinelearning.github.io/webmcp/ (CG draft, 14 Dec 2026) —
// window.toolManager.registerTool(tool, { signal }); abort the signal to unregister.
// Browsers without the API get nothing: no tools, no UI, no errors.
import {
  creatorTools,
  needsAutoLayout,
  type CoreDoc,
  type DocResult,
  type ToolDefinition,
} from '@udtc/adapters/tools';
import { goldenFull } from '@udtc/engine';
import { scenarioSchema } from '@udtc/schema';
import nodeCatalog from '../../../docs/creator/node-catalog.md?raw';
import { useCreatorStore } from './store';
import { flowToSchema } from './utils/serializer';
import type { ScenarioDoc } from './types';

interface WebMcpTool {
  name: string;
  naturalLanguageProperties: {
    title?: string;
    description: string;
    inputSchema: object;
    outputSchema: object;
    annotations?: { readOnlyHint?: boolean; consequentialHint?: boolean };
  };
  execute: (input: Record<string, unknown>, options: { signal: AbortSignal }) => Promise<unknown>;
}

interface ToolManager {
  registerTool(tool: WebMcpTool, options?: { signal?: AbortSignal }): Promise<void>;
}

// Saving and exporting stay user actions in the toolbar.
const NOT_EXPOSED = new Set(['creator_export_scenario']);

/** The open document with the canvas's current positions flushed in. */
function liveDoc(): ScenarioDoc {
  const { schemaDoc, rfNodes, rfEdges } = useCreatorStore.getState();
  if (!schemaDoc) {
    throw new Error('No scenario is open. Call creator_new_scenario or creator_load_scenario.');
  }
  return flowToSchema(rfNodes, rfEdges, schemaDoc);
}

/** new/load replace the open scenario, so they never discard unsaved work. */
function refuseIfDirty(): void {
  if (useCreatorStore.getState().isDirty) {
    throw new Error(
      'The open scenario has unsaved changes. Ask the user to save it (or discard it) first.',
    );
  }
}

/** The Import path: a fresh scenario, auto-laid out when any node lacks a position. */
function openScenario(doc: CoreDoc): void {
  const store = useCreatorStore.getState();
  store.clearScenario();
  store.loadScenario(doc as unknown as ScenarioDoc, needsAutoLayout(doc));
}

function run(def: ToolDefinition, input: Record<string, unknown>): unknown {
  const doc =
    def.doc === 'inline' ? input.doc : def.doc === 'none' ? undefined : (liveDoc() as unknown);
  const { doc: _inline, ...args } = input;
  const replacesScenario = def.returnsDoc && def.doc !== 'draft';
  if (replacesScenario) refuseIfDirty();
  const out = def.run(args, doc);
  if (!def.returnsDoc) return out;
  const { doc: next, result } = out as DocResult<unknown>;
  if (def.doc === 'draft') useCreatorStore.getState().applyAgentDoc(next as unknown as ScenarioDoc);
  else openScenario(next);
  return result;
}

function toWebMcp(def: ToolDefinition): WebMcpTool {
  // load takes the document inline; every other tool works on the open scenario.
  const inputSchema =
    def.doc === 'inline'
      ? {
          ...def.inputSchema,
          properties: {
            doc: {
              type: 'object',
              description: 'A whole scenario document (the JSON the Creator exports).',
            },
            ...(def.inputSchema.properties as object),
          },
          required: ['doc', ...((def.inputSchema.required as string[] | undefined) ?? [])],
        }
      : def.inputSchema;
  const scope =
    def.doc === 'none' && !def.returnsDoc ? '' : ' Works on the scenario open in the Creator.';
  return {
    name: def.name,
    naturalLanguageProperties: {
      title: def.title,
      description: def.description + scope,
      inputSchema,
      outputSchema: def.outputSchema,
      annotations: {
        readOnlyHint: def.annotations.readOnlyHint ?? false,
        consequentialHint: def.returnsDoc ?? false,
      },
    },
    execute: async (input) => run(def, input),
  };
}

const getDocTool: WebMcpTool = {
  name: 'creator_get_doc',
  naturalLanguageProperties: {
    title: 'Get Authoring Document',
    description:
      'Get a scenario-authoring reference document. example: a complete scenario that passes ' +
      'every validation layer. node-catalog: what each graph node kind does and which kinds the ' +
      'engine runs. schema: the full JSON Schema (large).',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', enum: ['example', 'node-catalog', 'schema'] } },
      required: ['name'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, text: { type: 'string' } },
    },
    annotations: { readOnlyHint: true },
  },
  execute: async ({ name }) => {
    const text =
      name === 'example'
        ? JSON.stringify(goldenFull)
        : name === 'schema'
          ? JSON.stringify(scenarioSchema)
          : nodeCatalog;
    return { name, text };
  },
};

/**
 * Register the creator tools with the page's WebMCP tool manager, if the browser has one. Returns
 * the cleanup that unregisters them (React StrictMode mounts twice in dev, and a duplicate name
 * rejects).
 */
export function registerWebMcpTools(win: Window = window): () => void {
  const manager = (win as Window & { toolManager?: ToolManager }).toolManager;
  if (typeof manager?.registerTool !== 'function') return () => {};
  const controller = new AbortController();
  const tools = [
    ...(creatorTools as ToolDefinition[]).filter((t) => !NOT_EXPOSED.has(t.name)).map(toWebMcp),
    getDocTool,
  ];
  for (const tool of tools) {
    manager.registerTool(tool, { signal: controller.signal }).catch((err: unknown) => {
      if (!controller.signal.aborted) console.warn(`WebMCP: could not register ${tool.name}`, err);
    });
  }
  return () => controller.abort();
}
