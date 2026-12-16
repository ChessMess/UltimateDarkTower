#!/usr/bin/env node
// Pre-release check: pack this server, install the tarball OUTSIDE the workspace (where nothing is
// hoisted for it), and drive the installed bin with BOTH protocol eras over BOTH transports:
//   - a 2025-era client (@modelcontextprotocol/sdk v1: initialize + sessions)
//   - a 2026-07-28 client (@modelcontextprotocol/client v2: stateless, per-request _meta)
// plus a cross-origin HTTP request, which must be refused.
//
// Not part of `pnpm run ci`: it needs the network, and the tarball resolves ultimatedarktower /
// ultimatedarktowerdata from the real registry. Run before releasing:
//   pnpm --filter mcp-server-return-to-dark-tower verify:pack
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  Client as ClientV2,
  StreamableHTTPClientTransport as HttpV2,
} from '@modelcontextprotocol/client';
import { StdioClientTransport as StdioV2 } from '@modelcontextprotocol/client/stdio';
import { Client as ClientV1 } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport as StdioV1 } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport as HttpV1 } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'mcp-verify-pack-'));
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });

let httpProc;
try {
  console.log(`packing into ${work}`);
  run('pnpm', ['run', 'build'], pkgDir);
  run('pnpm', ['pack', '--pack-destination', work], pkgDir);
  const tarball = readdirSync(work).find((f) => f.endsWith('.tgz'));
  writeFileSync(join(work, 'package.json'), '{"name":"verify-pack","private":true}');
  run('npm', ['install', '--no-audit', '--no-fund', join(work, tarball)], work);
  const bin = join(work, 'node_modules', 'mcp-server-return-to-dark-tower', 'dist', 'index.js');

  async function exercise(label, client, transport, expectVersion) {
    await client.connect(transport);
    // A v2 client that silently fell back to the 2025 legacy path would still pass every call
    // below, so pin the negotiated revision: the modern leg must really be 2026-07-28.
    const version = client.getNegotiatedProtocolVersion?.();
    if (expectVersion) assert.equal(version, expectVersion, `${label}: negotiated ${version}`);
    const { tools } = await client.listTools();
    assert.ok(tools.length > 10, `${label}: expected the tower tools, got ${tools.length}`);
    // Reads a markdown file from the installed package — catches a broken game-content copy/path.
    const { contents } = await client.readResource({ uri: 'tower://game/rules' });
    assert.ok(contents[0].text.length > 100, `${label}: game-content resource came back empty`);
    // The glyph SVGs are copied in from @udtc/assets at build time; catches a missing copy.
    const glyph = await client.readResource({ uri: 'tower://glyphs/cleanse' });
    assert.ok(glyph.contents[0].text.includes('<svg'), `${label}: glyph SVG came back empty`);
    const res = await client.callTool({ name: 'tower_get_state', arguments: {} });
    assert.ok(!res.isError, `${label}: tower_get_state errored: ${JSON.stringify(res.content)}`);
    // Creator tools: the bundled @udtc/* code (ajv, engine) and the copied node catalog.
    const catalog = await client.readResource({ uri: 'udt-creator://node-catalog' });
    assert.ok(catalog.contents[0].text.length > 1000, `${label}: node catalog came back empty`);
    const golden = await client.readResource({ uri: 'udt-creator://examples/golden' });
    const doc = JSON.parse(golden.contents[0].text);
    const valid = await client.callTool({ name: 'creator_validate', arguments: { doc } });
    assert.equal(valid.structuredContent?.allOk, true, `${label}: golden did not validate`);
    // Drafts must survive across requests: over HTTP every request gets a fresh McpServer.
    const created = await client.callTool({
      name: 'creator_new_scenario',
      arguments: { title: 'Verify Pack' },
    });
    const { draftId } = created.structuredContent ?? {};
    const exported = await client.callTool({
      name: 'creator_export_scenario',
      arguments: { draftId },
    });
    assert.equal(
      exported.structuredContent?.filename,
      'verify-pack.json',
      `${label}: draft did not survive to export: ${JSON.stringify(exported.content)}`,
    );
    const sim = await client.callTool({ name: 'creator_simulate', arguments: { doc } });
    assert.ok(
      ['won', 'lost', 'ended'].includes(sim.structuredContent?.outcome),
      `${label}: simulate gave ${JSON.stringify(sim.structuredContent)}`,
    );
    await client.close();
    console.log(
      `ok  ${label} [${version ?? 'legacy'}]: ${tools.length} tools, resources read, tower + creator tools called`,
    );
  }

  const info = { name: 'verify-pack', version: '0.0.0' };
  // v2 clients default to the legacy 2025 handshake; pinning forces the modern 2026-07-28 path
  // (no probe-and-fallback), so a server that can't speak it fails loudly instead of degrading.
  const modern = { versionNegotiation: { mode: { pin: '2026-07-28' } } };
  const stdioArgs = { command: process.execPath, args: [bin, '--stdio-only'], stderr: 'ignore' };
  await exercise('stdio  / 2025-era (sdk v1)', new ClientV1(info), new StdioV1(stdioArgs));
  await exercise(
    'stdio  / 2026-07-28 (v2)',
    new ClientV2(info, modern),
    new StdioV2(stdioArgs),
    '2026-07-28',
  );

  const port = 3900 + Math.floor(Math.random() * 90);
  httpProc = spawn(process.execPath, [bin, '--http-only', '--port', String(port)], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    httpProc.stderr.on('data', (d) => String(d).includes('listening') && resolve());
    httpProc.on('exit', (code) => reject(new Error(`HTTP server exited early (${code})`)));
  });
  const url = new URL(`http://localhost:${port}/mcp`);
  await exercise('http   / 2025-era (sdk v1)', new ClientV1(info), new HttpV1(url));
  await exercise(
    'http   / 2026-07-28 (v2)',
    new ClientV2(info, modern),
    new HttpV2(url),
    '2026-07-28',
  );

  const foreign = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: '{}',
  });
  assert.equal(foreign.status, 403, `cross-origin POST should be refused, got ${foreign.status}`);
  const health = await fetch(`http://localhost:${port}/health`);
  assert.equal(health.status, 200, '/health should still answer');
  console.log('ok  http: cross-origin refused (403), /health answers');
  console.log('\nverify:pack passed');
} finally {
  httpProc?.kill();
  rmSync(work, { recursive: true, force: true });
}
