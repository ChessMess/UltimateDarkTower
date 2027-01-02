# Designing scenarios with an AI

An AI assistant can build and check Creator scenarios for you. There are two ways to connect one,
and both use the same tools, so they behave the same way.

**New to this?** Start with the step-by-step [quick start](ai-quickstart.md).

|                   | MCP server                                                      | WebMCP in the Creator tab                         |
| ----------------- | --------------------------------------------------------------- | ------------------------------------------------- |
| Works with        | Claude Desktop, Claude Code, Cursor, VS Code and other MCP apps | a browser agent in a browser that supports WebMCP |
| Where the work is | a **draft** kept by the server                                  | the scenario **open in the Creator**, edited live |
| Getting it in     | export the JSON, then **Import** it in the Creator              | nothing to do: the edits are on the canvas        |
| Undo              | the AI keeps editing the draft                                  | each AI edit is one **Ctrl/Cmd-Z**                |

## With the MCP server

Install `mcp-server-return-to-dark-tower` (setup for each app is in its
[README](../../apps/mcp-server/README.md)). The scenario tools don't need a tower. Then ask, for
example:

> Use the design_scenario prompt with the theme "the heroes defend the citadel against Ashstrider".

The AI starts a draft, edits it a few changes at a time, validates it with the same checks the
Creator and Player use, plays it through with `creator_simulate`, and exports it. Save the
exported JSON as a `.json` file and open it with **Import**.

- Drafts live in the server's memory. They expire after 2 hours unused, at most 20 are kept, and
  restarting the server loses them. Export to keep one.
- If any node in the imported file has no canvas position, Import lays out the whole graph
  automatically.

## With WebMCP

[WebMCP](https://webmachinelearning.github.io/webmcp/) lets a web page offer tools to an AI agent
running in the browser. It is an early draft standard, and browser support is still experimental.
When the Creator runs in a browser that supports it, it offers the same `creator_*` tools, working
on the scenario you have open:

- The agent's edits appear on the canvas as it makes them. Nodes it adds without a position are
  placed in a row under your graph, so your layout doesn't move.
- Each agent edit is one undo step.
- The agent can't start or load a different scenario while yours has unsaved changes, and it
  can't save or export: those stay your buttons.

In a browser without WebMCP, nothing changes.

## The tools

| Tool                      | What it does                                                             |
| ------------------------- | ------------------------------------------------------------------------ |
| `creator_new_scenario`    | Start a scenario: a minimal valid one, or a copy of the example          |
| `creator_load_scenario`   | Start from an existing scenario's JSON                                   |
| `creator_get_scenario`    | Read the scenario, or one part of it                                     |
| `creator_patch_scenario`  | Edit it with JSON Patch; returns the new validation                      |
| `creator_validate`        | The Creator's and Player's validation: schema, references, graph, engine |
| `creator_simulate`        | Play it to the end with default choices and report how it ended          |
| `creator_export_scenario` | The finished JSON (MCP server only; refused until it validates)          |
| `creator_list_reference`  | Real hero, foe, adversary, ally, location and node-kind ids              |
| `creator_get_doc`         | The example scenario, the [node catalog](node-catalog.md) or the schema  |

## Pages of the story

`library.quests.<id>.scene` is shown full-screen when that quest is completed. `library.adversary` can have `arrival`,
`epilogue` (the hero wins) and `defeat` (the hero loses). Each is `{ text, artRef?, soundRef? }`. Words after an empty
line (`\n\n`) are set apart, which suits what the page brings: "You find the silver.\n\nGain 2 spirit." A picture
wider than it is tall fills the screen with the words over its foot; any other stands beside the words.
In the Creator, **Edit the story pages…** has a form for all of these.

## The About page

Players can read about a scenario before they play it. The page comes from `meta`: `description` is the introduction,
`about` holds `coverRef` (a key in `library.resources.images`), `players`, `playTime`, `difficulty` and `notes`, and
`credits` lists the pictures, music and ideas used. Notes can use headings, lists, bold, italics and links. The list of
figures from the box is worked out from the scenario, so don't write it in the notes. In the Creator, **Edit the About
page…** has a form for all of this and can export it as a `.md` file.
