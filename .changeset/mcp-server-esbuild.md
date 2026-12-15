---
'mcp-server-return-to-dark-tower': patch
---

Build the server as a single esbuild bundle (`dist/index.js`) instead of a `tsc` file tree. No
change to tools, resources, prompts or CLI flags. This prepares the server to bundle the Creator's
scenario-authoring code. The package no longer ships `.d.ts` files, which it never needed as a CLI.
