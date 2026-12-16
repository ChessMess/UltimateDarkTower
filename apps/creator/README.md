<h1 align="center">UDT Scenario Creator</h1>

<p align="center">
  Design your own <em>Return to Dark Tower</em> scenarios as a node graph, check them with the same rules the Player uses, and play them through before anyone sits down at the table.
</p>

---

> **Want an AI to build scenarios for you?** Start with the [AI quick start](../../docs/creator/ai-quickstart.md):
> install one thing, connect Claude, ask for a scenario, import it here. No tower or coding needed.

## What this is

A browser app for authoring custom scenarios. A scenario is a single JSON document: its setup
(adversary, foes, ally, difficulty), a library (quests, buildings, decks, dungeons, boards) and a
**graph** of nodes that drives the game turn by turn. The [Player](../player) loads the same file
to run it.

**Live:** https://chessmess.github.io/UltimateDarkTower/creator/

The workspace has four views:

- **Canvas**: the scenario graph. Drag nodes from the palette and wire their outputs together.
- **Decks**: build the card decks a scenario uses.
- **Dungeons**: lay out dungeon rooms. The graph's dungeon room nodes follow from them.
- **Boards**: draw a custom game board. See [Board Designer](../../docs/creator/board-designer.md).

Below the canvas, **Problems** lists what fails validation, and **Simulator (L4)** plays the
scenario on the real engine, with a 3D view of the tower.

## Design with an AI

An AI assistant can build and check scenarios with the same validation and engine, in two ways:

- **The MCP server** ([`mcp-server-return-to-dark-tower`](../mcp-server)): Claude Desktop, Claude
  Code, Cursor and other MCP apps build a draft, and you **Import** the exported JSON. No tower
  needed.
- **WebMCP in this tab**: a browser agent edits the scenario you have open, and each edit is one
  undo step. Browser support is still experimental.

Both use the same `creator_*` tools. See [Designing scenarios with an AI](../../docs/creator/ai-authoring.md).

## Docs

| Doc                                                        | What it covers                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Node catalog](../../docs/creator/node-catalog.md)         | Every node kind, its props and outputs, and which ones the engine runs |
| [Saving and loading](../../docs/creator/save-load.md)      | The browser library vs. exported `.json` files, and why it matters     |
| [Board Designer](../../docs/creator/board-designer.md)     | Custom boards: art, locations, spots and adjacency                     |
| [AI quick start](../../docs/creator/ai-quickstart.md)      | Step-by-step: connect Claude and make your first scenario              |
| [Designing with an AI](../../docs/creator/ai-authoring.md) | The MCP server and WebMCP routes                                       |

## Running it

From the repo root:

```bash
pnpm install
pnpm run dev:creator   # http://localhost:5173
```

It builds `@udtc/engine` first on its own. More in
[local development](../../docs/local-development.md).

## Contributing

- `src/types/index.ts` `NODE_KINDS` is the canonical list of node kinds. Adding one means updating
  the schema (`@udtc/schema`), the engine (`@udtc/engine`) and the node catalog together;
  `pnpm validate:nodes` (part of `pnpm run ci`) checks that they agree.
- Before committing, run `pnpm run ci` from the root, and add a changeset for user-facing changes.

The Creator is private (`@udtc/creator`) and isn't published to npm.
