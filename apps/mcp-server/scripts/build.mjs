// Bundles src/index.ts into a single dist/index.js with esbuild.
//
// Everything this package declares in `dependencies`/`peerDependencies` stays external (npm
// installs it). Everything else is bundled — in particular the private, unpublished `@udtc/*`
// Creator packages, which can't be installed from npm. That's also why this can't use
// `--packages=external` (the flag core/game-data use): it would externalize `@udtc/*` too.
//
// The metafile check fails the build when:
//   - an external import isn't a declared dependency (it would crash on `npx` install), or
//   - something browser-only got bundled (three.js, the display/board renderers, React), which
//     means a `@udtc/adapters` barrel import slipped in instead of `@udtc/adapters/tools`.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const declared = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];

const outfile = join(pkgDir, 'dist/index.js');
const result = await build({
  entryPoints: [join(pkgDir, 'src/index.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  // A package name also matches its subpaths (`@modelcontextprotocol/server/stdio`).
  external: declared,
  metafile: true,
  logLevel: 'warning',
});

const problems = [];

// Bare specifier → package name (`@scope/name/sub` → `@scope/name`, `name/sub` → `name`).
const packageOf = (spec) =>
  spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
const builtins = new Set(builtinModules);
for (const output of Object.values(result.metafile.outputs)) {
  for (const imp of output.imports) {
    if (!imp.external) continue;
    const name = packageOf(imp.path.replace(/^node:/, ''));
    if (builtins.has(name) || declared.includes(name)) continue;
    problems.push(`external import "${imp.path}" is not a declared dependency`);
  }
}

const FORBIDDEN =
  /\/(three|ultimatedarktowerdisplay|ultimatedarktowerboard|react|react-dom|@xyflow)\//;
for (const input of Object.keys(result.metafile.inputs)) {
  if (FORBIDDEN.test(input)) problems.push(`browser-only module bundled: ${input}`);
}

if (!readFileSync(outfile, 'utf8').startsWith('#!/usr/bin/env node\n')) {
  problems.push('dist/index.js lost its #!/usr/bin/env node line (bin entry point)');
}

if (problems.length) {
  console.error('mcp-server build check failed:\n  ' + problems.join('\n  '));
  process.exit(1);
}
