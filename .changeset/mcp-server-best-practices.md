---
'mcp-server-return-to-dark-tower': patch
---

Follow MCP 2026-07-28 best practices: the 12 query tools now declare `readOnlyHint`, the server sends usage `instructions` to clients, a client can run at most 32 tool calls at once (extra calls get a "Tower is busy" error), and shutdown now finishes in-flight requests before releasing the tower.
