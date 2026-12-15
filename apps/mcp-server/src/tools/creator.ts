// Scenario-authoring tools and resources. The tool logic and schemas live in the shared core
// (`@udtc/adapters/tools`, bundled at build time); this file only adapts them to MCP: it adds the
// host-only `doc` argument, and returns structuredContent plus the same JSON as text.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromJsonSchema, type McpServer } from '@modelcontextprotocol/server';
import { creatorTools, type JsonSchema, type ToolDefinition } from '@udtc/adapters/tools';
import { goldenFull } from '@udtc/engine';
import { scenarioSchema } from '@udtc/schema';
import { z } from 'zod';

const DOC_PROPERTY = {
  type: 'object',
  description:
    'The whole scenario document: the JSON the Creator exports (schemaVersion, meta, setup, ' +
    'graph, ...). Call creator_get_doc with name "example" for a complete one.',
};

function withDoc(schema: JsonSchema): JsonSchema {
  return {
    ...schema,
    properties: { doc: DOC_PROPERTY, ...(schema.properties as object) },
    required: ['doc', ...((schema.required as string[] | undefined) ?? [])],
  };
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
  for (const def of creatorTools as ToolDefinition<Record<string, unknown>, object>[]) {
    server.registerTool(
      def.name,
      {
        title: def.title,
        description: def.description,
        inputSchema: fromJsonSchema<Record<string, unknown>>(
          def.takesDoc ? withDoc(def.inputSchema) : def.inputSchema,
        ),
        outputSchema: fromJsonSchema<Record<string, unknown>>(def.outputSchema),
        annotations: def.annotations,
      },
      async (args) => {
        const { doc, ...rest } = args;
        try {
          const out = def.run(rest, doc) as Record<string, unknown>;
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
        'its props, and which kinds the engine runs (Creator-only kinds validate but fault in ' +
        'simulation). schema: the full JSON Schema (large; prefer the example and catalog). Also ' +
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
        '(Creator-only kinds validate but fault in simulation).',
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
