#!/usr/bin/env node
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { serveStdio, type StdioServerHandle } from '@modelcontextprotocol/server/stdio';
import {
  localhostHostValidation,
  localhostOriginValidation,
  toNodeHandler,
} from '@modelcontextprotocol/node';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';

import { parsePort } from './cli.js';
import { TowerController } from './tower-controller.js';
import { StderrLogOutput } from './utils/logger.js';
import { registerConnectionTools } from './tools/connection.js';
import { registerAudioTools } from './tools/audio.js';
import { registerLightTools } from './tools/lights.js';
import { registerDrumTools } from './tools/drums.js';
import { registerSealTools } from './tools/seals.js';
import { registerStateTools } from './tools/state.js';
import { registerCreatorPrompts, registerCreatorTools } from './tools/creator.js';
import { registerResources } from './resources/index.js';
import { registerPrompts } from './prompts/index.js';

// Read from package.json so Changesets' version bump is the single source of
// truth — a hardcoded literal here silently reported 0.1.0 while the package
// was published at 1.0.0. Resolved at runtime (not imported) because tsconfig's
// rootDir is src/, which excludes package.json from the program.
const VERSION: string = createRequire(import.meta.url)('../package.json').version;

function registerAll(server: McpServer, tower: TowerController): void {
  registerConnectionTools(server, tower);
  registerAudioTools(server, tower);
  registerLightTools(server, tower);
  registerDrumTools(server, tower);
  registerSealTools(server, tower);
  registerStateTools(server, tower);
  registerResources(server, tower);
  registerPrompts(server);
  registerCreatorTools(server);
  registerCreatorPrompts(server);
}

// Parse CLI args
const args = process.argv.slice(2);
const stdioOnly = args.includes('--stdio-only');
const httpOnly = args.includes('--http-only');
const portIndex = args.indexOf('--port');
let httpPort = 3001;
if (portIndex !== -1) {
  try {
    httpPort = parsePort(args[portIndex + 1]);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}

// Shared tower controller singleton. All state lives here (and in other module scope), never on
// an McpServer: under the 2026-07-28 spec there are no protocol sessions, and the HTTP handler
// builds a fresh McpServer per request from the factory below.
const tower = TowerController.getInstance();

// One factory serves both transports AND both protocol eras: the SDK answers 2026-07-28 clients
// natively and 2025-era (initialize/session) clients through its stateless legacy fallback.
// It must only register — it runs on every HTTP request.
// The tool, prompt and resource lists are fixed per build, so clients may cache them for an hour.
// resources/read is left at the SDK default: the tower:// resources are live state.
const LISTED = { ttlMs: 3_600_000, cacheScope: 'public' as const };
const LIST_CACHE = {
  'tools/list': LISTED,
  'prompts/list': LISTED,
  'resources/list': LISTED,
  'resources/templates/list': LISTED,
};

const INSTRUCTIONS =
  'Controls a physical Return to Dark Tower over Bluetooth. Call tower_connect before any ' +
  'other tower tool, and tower_calibrate before rotating drums or breaking seals. The tower ' +
  'runs one command at a time, at least 250 ms apart, so prefer one light sequence or ' +
  'tower_set_lights call over many single-LED calls. The creator_* tools need no tower: they ' +
  'validate, simulate and look up reference ids for scenario documents.';

function serverFactory(name: string): () => McpServer {
  return () => {
    const server = new McpServer(
      { name, version: VERSION },
      { instructions: INSTRUCTIONS, cacheHints: LIST_CACHE },
    );
    registerAll(server, tower);
    return server;
  };
}

// The SDK swallows transport/factory/protocol failures unless given an `onerror`; without this a
// broken registration or stdin failure leaves a silent, dead server. stderr, never stdout.
const onerror = (error: Error): void => console.error('MCP error:', error);

let stdioHandle: StdioServerHandle | null = null;
let httpServer: Server | null = null;
let mcpHandler: ReturnType<typeof createMcpHandler> | null = null;

function startStdio(): void {
  stdioHandle = serveStdio(serverFactory('return-to-dark-tower'), { onerror });
}

function startHttp(): void {
  // Scenario documents with embedded art outgrow the SDK's 4 MiB default; stdio already allows 10 MB.
  mcpHandler = createMcpHandler(serverFactory('return-to-dark-tower-http'), {
    onerror,
    maxRequestBodySize: 8 * 1024 * 1024,
  });
  const handleMcp = toNodeHandler(mcpHandler);
  // DNS-rebinding protection. Origin validation is required by the 2026-07-28 Streamable HTTP
  // transport; the v1 server only checked Host. Both guards answer a rejected request (403)
  // themselves and return false.
  const validateHost = localhostHostValidation();
  const validateOrigin = localhostOriginValidation();

  httpServer = createServer((req, res) => {
    if (!validateHost(req, res)) return;
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;

    if (path === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          towerConnected: tower.isConnected,
          towerCalibrated: tower.isCalibrated,
        }),
      );
      return;
    }

    if (path !== '/mcp') {
      res.writeHead(404).end();
      return;
    }

    if (!validateOrigin(req, res)) return;
    handleMcp(req, res).catch((err: unknown) => {
      console.error('MCP HTTP request failed:', err);
      if (!res.headersSent) res.writeHead(500).end();
    });
  });

  // Loopback only. The Host/Origin guards stop *browser* DNS-rebinding, not other machines: a LAN
  // client can simply send `Host: localhost`. Binding 127.0.0.1 is what keeps the tower off the
  // network. (Node's connect falls back across address families, so `localhost` URLs still work.)
  httpServer.listen(httpPort, '127.0.0.1', () => {
    console.error(`Dark Tower MCP HTTP server listening on http://localhost:${httpPort}/mcp`);
  });
}

// Graceful shutdown: stop taking requests, let in-flight ones finish, then release the tower.
// A tower command mid-flight still owns the BLE link, so the tower goes last. A second signal,
// or a request that never finishes, gets a hard exit after 5 s.
let shuttingDown = false;
async function shutdown(): Promise<void> {
  if (shuttingDown) process.exit(1);
  shuttingDown = true;
  console.error('Shutting down...');
  setTimeout(() => process.exit(1), 5000).unref();
  try {
    const server = httpServer;
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await mcpHandler?.close();
    await stdioHandle?.close();
  } catch (err) {
    console.error('Shutdown error:', err);
  } finally {
    await tower.cleanup();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start
// MCP logging is deprecated in 2026-07-28 (and may only be sent when a request opts in), so tower
// logs go to stderr in every mode — never stdout, which carries the stdio protocol. Clients such as
// Claude Desktop capture stderr into their MCP log files. (Default mode always made this call;
// --http-only used to skip it and fall back to the library's own console output.)
tower.setLoggerOutputs([new StderrLogOutput()]);
if (!httpOnly) {
  startStdio();
  if (!stdioOnly) console.error('Stdio transport started');
}
if (!stdioOnly) startHttp();
