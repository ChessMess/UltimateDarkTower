---
'mcp-server-return-to-dark-tower': major
---

Move to the MCP 2026-07-28 specification on the v2 TypeScript SDK (`@modelcontextprotocol/server` + `@modelcontextprotocol/node`, replacing `@modelcontextprotocol/sdk`).

The server now speaks the stateless 2026-07-28 protocol and still serves 2025-era clients, so existing client configs keep working. Tool, resource and prompt names and arguments are unchanged.

Breaking changes:

- **Logs go to stderr.** Tower/Bluetooth logs are no longer sent as MCP `notifications/message` (deprecated in 2026-07-28). Desktop clients such as Claude Desktop collect stderr in their MCP log files.
- **No HTTP sessions.** `Mcp-Session-Id` is no longer issued. `GET /mcp` (standalone SSE stream) and `DELETE /mcp` (session teardown) now answer `405`. `POST /mcp` and `GET /health` work as before.
- **Cross-origin HTTP requests are refused.** In addition to the existing localhost `Host` check, a request carrying a browser `Origin` header is accepted only from a localhost page (`403` otherwise), as the 2026-07-28 Streamable HTTP transport requires.
- **HTTP listens on loopback only (`127.0.0.1`).** It previously bound every interface, so any machine on the network could reach the tower by sending `Host: localhost`. `http://localhost:<port>/mcp` URLs keep working; a literal `http://[::1]:<port>` URL no longer does.
- **express removed.** The HTTP listener is plain `node:http`; `express` is no longer a dependency.
