---
'mcp-server-return-to-dark-tower': minor
---

Add the six glyph icon resources the README has always listed but the server never registered: `tower://glyphs/cleanse`, `quest`, `battle`, `banner`, `reinforce` and `all` (a combined sheet), served as SVG (`image/svg+xml`). `tower://glyphs` (the glyph positions) is unchanged.

README fixes: correct resource counts, remove a leftover dependencies table that still listed `@modelcontextprotocol/sdk` and `express`, describe the esbuild build, and note what `creator_simulate` does and doesn't test and what to do when a draft id is unknown.
