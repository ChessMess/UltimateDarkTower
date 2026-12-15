/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  base: '/', // Pages base is set via --base in deploy-pages.yml
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    dedupe: ['react', 'react-dom', 'three', 'gsap', '@dimforge/rapier3d-compat'],
  },
  optimizeDeps: {
    // Pre-bundle the linked @udtc/* workspace libs so their file: links resolve cleanly in dev.
    // `ultimatedarktower` no longer needs listing here: since v7.0.0 it ships a `browser` export
    // condition (dist/browser/index.mjs) with no `createRequire`/noble banner, so Vite resolves a
    // browser-safe entry directly — no CJS alias, and no eager-noble `os.platform` crash on cold cache.
    include: ['@udtc/engine', '@udtc/schema', '@udtc/adapters', '@udtc/adapters/tools'],
    // NEVER pre-bundle @udtc/assets: the dep optimizer rewrites `new URL(..., import.meta.url)`
    // relative to node_modules/.vite/deps and has no `import.meta.glob` handling, so a pre-bundled
    // copy either 404s every asset or throws at runtime. Dev-only, so it looks like a mystery.
    exclude: ['@udtc/assets'],
  },
  server: {
    port: 5174,
  },
  preview: {
    port: 4174,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
