/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/** For the log (src/log.ts): which code this is. `-dirty` with changes that aren't committed. */
function commit() {
  try {
    return execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}

// Deployed to the unified Pages site at /UltimateDarkTower/digital/. The base is
// injected by deploy-pages.yml (--base); '/' keeps local dev/build path-agnostic.
export default defineConfig({
  base: '/',
  define: { __COMMIT__: JSON.stringify(commit()) },
  plugins: [react()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
  },
  preview: {
    port: process.env.PORT ? Number(process.env.PORT) : 4173,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    // The UDT libraries externalize these peers; a duplicate copy breaks the
    // single shared 3D scene. Force one instance. See PRD-00 FR-00.3.
    dedupe: ['three', 'gsap', '@dimforge/rapier3d-compat', 'react', 'react-dom'],
  },
  optimizeDeps: {
    // Pre-bundle the linked libs so file: links resolve cleanly in dev. `ultimatedarktower`
    // no longer needs listing here: since v7.0.0 it ships a `browser` export condition
    // (dist/browser/index.mjs) with no `createRequire`/noble banner, so Vite resolves a
    // browser-safe entry directly.
    include: [
      'ultimatedarktowerdisplay',
      'ultimatedarktowerdisplay/physics',
      'ultimatedarktowerboard',
    ],
    // NEVER pre-bundle @udtc/assets: the dep optimizer rewrites `new URL(..., import.meta.url)`
    // relative to node_modules/.vite/deps and has no `import.meta.glob` handling, so a pre-bundled
    // copy either 404s every asset or throws at runtime. Dev-only, so it looks like a mystery.
    exclude: ['@udtc/assets'],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
