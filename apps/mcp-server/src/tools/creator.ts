// Scenario-authoring tools and resources. The tool logic and schemas live in the shared core
// (`@udtc/adapters/tools`, bundled at build time); this file only adapts them to MCP: it adds the
// host-only `doc`/`draftId` arguments, keeps drafts (../drafts.ts), and returns structuredContent
// plus the same JSON as text.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromJsonSchema, type McpServer } from '@modelcontextprotocol/server';
import {
  creatorTools,
  type DocResult,
  type JsonSchema,
  type ToolDefinition,
} from '@udtc/adapters/tools';
import { goldenFull } from '@udtc/engine';
import { scenarioSchema } from '@udtc/schema';
import { z } from 'zod';
import { createDraft, DRAFT_POLICY, getDraft, updateDraft } from '../drafts.js';

const DOC_PROPERTY = {
  type: 'object',
  description:
    'A whole scenario document: the JSON the Creator exports (schemaVersion, meta, setup, ' +
    'graph, ...). Call creator_get_doc with name "example" for a complete one.',
};
const DRAFT_PROPERTY = {
  type: 'string',
  description: 'A draft id from creator_new_scenario or creator_load_scenario.',
};

// Add the host-only arguments the core leaves out (see ToolDefinition.doc in the core).
function hostSchema(def: ToolDefinition): JsonSchema {
  const props = (def.inputSchema.properties as object | undefined) ?? {};
  const required = (def.inputSchema.required as string[] | undefined) ?? [];
  switch (def.doc) {
    case 'none':
      return def.inputSchema;
    case 'inline':
      return {
        ...def.inputSchema,
        properties: { doc: DOC_PROPERTY, ...props },
        required: ['doc', ...required],
      };
    case 'draft':
      return {
        ...def.inputSchema,
        properties: { draftId: DRAFT_PROPERTY, ...props },
        required: ['draftId', ...required],
      };
    case 'either':
      return {
        ...def.inputSchema,
        properties: { draftId: DRAFT_PROPERTY, doc: DOC_PROPERTY, ...props },
      };
  }
}

function hostDescription(def: ToolDefinition): string {
  if (def.doc === 'either') return `${def.description} Pass draftId, or a whole doc.`;
  if (def.doc === 'draft' || def.returnsDoc) return `${def.description} ${DRAFT_POLICY}`;
  return def.description;
}

function resolveDoc(def: ToolDefinition, args: Record<string, unknown>): unknown {
  const { draftId, doc } = args as { draftId?: string; doc?: unknown };
  if (def.doc === 'inline') return doc;
  if (def.doc === 'draft') return getDraft(draftId!);
  if (def.doc === 'either') {
    if ((draftId === undefined) === (doc === undefined))
      throw new Error('Pass exactly one of draftId or doc.');
    return draftId !== undefined ? getDraft(draftId) : doc;
  }
  return undefined;
}

function runTool(def: ToolDefinition, args: Record<string, unknown>): Record<string, unknown> {
  const { draftId, doc: _doc, ...rest } = args as { draftId?: string; doc?: unknown };
  const out = def.run(rest, resolveDoc(def, args));
  if (!def.returnsDoc) return out as Record<string, unknown>;
  const { doc, result } = out as DocResult<Record<string, unknown>>;
  if (def.doc === 'draft') {
    updateDraft(draftId!, doc);
    return { draftId, ...result };
  }
  return { draftId: createDraft(doc), ...result };
}

// The static resources only change with a new build of the server.
const STATIC = { ttlMs: 3_600_000, cacheScope: 'public' as const };

// Built into dist/ by the build script; read from the repo docs under tsx/vitest.
const here = dirname(fileURLToPath(import.meta.url));
function nodeCatalog(): string {
  for (const p of [
    join(here, 'node-catalog.md'),
    join(here, '../../../../docs/creator/node-catalog.md'),
  ]) {
    if (existsSync(p)) return readFileSync(p, 'utf-8');
  }
  throw new Error('node-catalog.md is missing from the build');
}

export function registerCreatorTools(server: McpServer): void {
  for (const def of creatorTools as ToolDefinition[]) {
    server.registerTool(
      def.name,
      {
        title: def.title,
        description: hostDescription(def),
        inputSchema: fromJsonSchema<Record<string, unknown>>(hostSchema(def)),
        outputSchema: fromJsonSchema<Record<string, unknown>>(def.outputSchema),
        annotations: def.annotations,
      },
      async (args) => {
        try {
          const out = runTool(def, args);
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(out) }],
            structuredContent: out,
          };
        } catch (err) {
          return {
            content: [
              { type: 'text' as const, text: err instanceof Error ? err.message : String(err) },
            ],
            isError: true,
          };
        }
      },
    );
  }

  // The same three documents as the udt-creator:// resources, as a tool. Some clients (Claude
  // Desktop among them) only let the user attach resources, so the model can't open them itself.
  const docs = {
    example: () => JSON.stringify(goldenFull),
    'node-catalog': nodeCatalog,
    schema: () => JSON.stringify(scenarioSchema),
  };
  server.registerTool(
    'creator_get_doc',
    {
      title: 'Get Authoring Document',
      description:
        'Get a scenario-authoring reference document. example: a complete scenario that passes ' +
        'every validation layer, to copy and adapt. node-catalog: what each graph node kind does, ' +
        'its props, and which kinds the engine runs (a scenario that uses any other kind ' +
        'fails validation). schema: the full JSON Schema (large; prefer the example and catalog). Also ' +
        'available as udt-creator:// resources.',
      inputSchema: z.object({ name: z.enum(['example', 'node-catalog', 'schema']) }),
      annotations: { readOnlyHint: true },
    },
    ({ name }) => ({ content: [{ type: 'text' as const, text: docs[name]() }] }),
  );

  const json = (uri: string, value: unknown) => ({
    contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(value) }],
  });

  server.registerResource(
    'creator-schema',
    'udt-creator://schema',
    {
      title: 'Scenario JSON Schema',
      description:
        'The JSON Schema (2020-12) every scenario document must match (validation layer l1).',
      mimeType: 'application/json',
      cacheHint: STATIC,
    },
    (uri) => json(uri.href, scenarioSchema),
  );

  server.registerResource(
    'creator-node-catalog',
    'udt-creator://node-catalog',
    {
      title: 'Scenario Node Catalog',
      description:
        'What every graph node kind does, its props, and whether the engine runs it ' +
        '(a scenario that uses any other kind fails validation).',
      mimeType: 'text/markdown',
      cacheHint: STATIC,
    },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: nodeCatalog() }] }),
  );

  server.registerResource(
    'creator-example-golden',
    'udt-creator://examples/golden',
    {
      title: 'Example Scenario (golden)',
      description: 'A complete scenario that passes all validation layers. Use it as a pattern.',
      mimeType: 'application/json',
      cacheHint: STATIC,
    },
    (uri) => json(uri.href, goldenFull),
  );
}

export function registerCreatorPrompts(server: McpServer): void {
  server.registerPrompt(
    'design_scenario',
    {
      title: 'Design a Scenario',
      description:
        'Design a custom Return to Dark Tower scenario with the creator_* tools: draft, edit, ' +
        'validate, simulate, export for the Creator.',
      argsSchema: z.object({
        theme: z.string().describe('What the scenario is about, e.g. "a siege of the citadel"'),
        difficulty: z.enum(['heroic', 'gritty']).optional().describe('Default heroic'),
        players: z.string().optional().describe('Player count to test with, 1-4 (default 1)'),
      }),
    },
    ({ theme, difficulty, players }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              `Design a Return to Dark Tower scenario: ${theme}.`,
              `Difficulty profile: ${difficulty ?? 'heroic'}. Test with ${players ?? '1'} player(s).`,
              '',
              'Work in small, checked steps:',
              '1. Read the node catalog (creator_get_doc "node-catalog") and the example ' +
                '(creator_get_doc "example"). Build only with node kinds marked Implemented: ' +
                'A scenario that uses a Creator-only kind fails validation.',
              '2. Look up real ids with creator_list_reference (adversaries, foes, heroes, ' +
                'allies, locations) instead of inventing them.',
              '3. Start a draft with creator_new_scenario (from "scaffold" for a fresh ' +
                'scenario, "example" to adapt the example).',
              '4. Edit with creator_patch_scenario, a few ops at a time. Each patch returns ' +
                'the validation; fix any errors before adding more.',
              '5. When it validates, run creator_simulate. If it faults or is capped, fix the ' +
                'graph and simulate again until it reaches won, lost or ended.',
              '6. Export with creator_export_scenario and tell me the filename, so I can save ' +
                'the JSON and open it with Import in the Creator.',
              '',
              'Describe the design before you start building, then summarize what you built.',
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
