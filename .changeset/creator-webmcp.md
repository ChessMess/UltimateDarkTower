---
'@udtc/creator': minor
---

The Creator offers its scenario tools to browser AI agents through WebMCP, when the browser supports it. An agent can create, read, edit, validate and simulate the open scenario with the same `creator_*` tools as the MCP server. Its edits appear on the canvas, each is one undo step, new nodes are placed under the graph instead of moving the author's layout, and it can't replace a scenario with unsaved changes or save or export. Browsers without WebMCP see no change. New guide: `docs/creator/ai-authoring.md`.
