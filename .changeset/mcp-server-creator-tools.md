---
'mcp-server-return-to-dark-tower': minor
'@udtc/adapters': minor
---

Add scenario-authoring tools that work without a tower: `creator_validate` (the Creator's and Player's four validation layers), `creator_simulate` (default-choice playthrough to an ending), `creator_get_doc` (the example scenario, node catalog or schema, for clients where the model cannot open resources itself) and `creator_list_reference` (real hero, foe, adversary, ally, location and node-kind ids). New resources serve the scenario schema, the node catalog and a complete example scenario. Tool, prompt and resource lists now carry a one-hour cache hint for 2026-07-28 clients. The tool definitions live in `@udtc/adapters/tools` so the Creator can register the same ones through WebMCP later.
