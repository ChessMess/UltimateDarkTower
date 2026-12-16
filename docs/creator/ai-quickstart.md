# Make scenarios with an AI: quick start

This page gets an AI assistant (Claude Desktop or Claude Code) building _Return to Dark Tower_
scenarios for the [Scenario Creator](https://chessmess.github.io/UltimateDarkTower/creator/). You
don't need a tower, and you don't need to know how to code.

**Short on patience?** Paste this link into your AI assistant and say _"Follow this guide and set it
up for me"_:

```text
https://raw.githubusercontent.com/ChessMess/UltimateDarkTower/main/docs/creator/ai-quickstart.md
```

The steps are written so an assistant can follow them too.

You found this from the [Ultimate Dark Tower site](https://chessmess.github.io/UltimateDarkTower/)?
You're in the right place. Everything below happens on your own computer; the site only hosts the
Creator you'll open in Step 5.

## What you'll end up with

You ask the AI for a scenario in plain words. It builds one, checks it with the same rules the
Creator uses, plays it through to make sure it ends, and gives you a `.json` file. You open that
file in the Creator with **Import**.

## Step 1: Install Node.js

1. Download **Node.js 22.13 or newer** from [nodejs.org](https://nodejs.org) (the "LTS" button is
   fine) and install it.
2. Check it: open Terminal (Mac) or Command Prompt (Windows) and run `node --version`. It should
   print `v22.13` or higher.

## Step 2: Connect the AI to the scenario tools

Pick the app you use.

### Claude Desktop

1. Find the config file. It may not exist yet; if not, create it as an empty file.
   - Mac: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
2. **Make a copy of the file first** if it already has content.
3. Add the `return-to-dark-tower` entry. If the file is empty, paste this whole thing:

   ```json
   {
     "mcpServers": {
       "return-to-dark-tower": {
         "command": "npx",
         "args": ["-y", "mcp-server-return-to-dark-tower", "--stdio-only"]
       }
     }
   }
   ```

   If the file already has an `"mcpServers"` section, add only the `"return-to-dark-tower": {...}`
   block inside it, next to the servers that are already there. **Don't replace the whole file**,
   or you'll lose your other servers.

4. **Mac only:** if you installed Node with Homebrew, Claude Desktop usually can't find it. Use the
   full path to `npx` and tell it where Node lives. Run `which npx` in Terminal to get the path
   (often `/opt/homebrew/bin/npx`), then use:

   ```json
   "return-to-dark-tower": {
     "command": "/opt/homebrew/bin/npx",
     "args": ["-y", "mcp-server-return-to-dark-tower", "--stdio-only"],
     "env": { "PATH": "/opt/homebrew/bin:/usr/bin:/bin" }
   }
   ```

5. **Windows only:** if it doesn't start, use `"command": "cmd"` and
   `"args": ["/c", "npx", "-y", "mcp-server-return-to-dark-tower", "--stdio-only"]`.
6. **Fully quit Claude Desktop** (⌘Q on Mac, or quit from the system tray on Windows; closing the
   window isn't enough) and open it again.

### Claude Code

Run this once in a terminal, then restart Claude Code:

```bash
claude mcp add return-to-dark-tower -- npx -y mcp-server-return-to-dark-tower --stdio-only
```

## Step 3: Check it works

In Claude Desktop, use the **Chats** tab and start a **new chat**. (Claude Desktop's **Code** tab
is Claude Code, which has its own settings from the Claude Code step above.)

Paste this:

> Using the return-to-dark-tower tools, get the example scenario with creator_get_doc (name
> "example"), validate it with creator_validate, and simulate it with creator_simulate. Tell me
> allOk and the simulate outcome.

You should get **allOk: true** and an outcome such as **lost**. A loss is normal here: the test
playthrough always takes the default choice, so the heroes don't do much. What matters is that it
reaches an ending with no fault.

If the AI says it doesn't have those tools, see [Troubleshooting](#troubleshooting).

## Step 4: Make a scenario

Ask for what you want, for example:

> Use the design_scenario prompt with the theme "a quick solo test against Ashstrider, heroic
> difficulty".

or just describe it:

> Make a short one-player scenario where the heroes must defeat the brigands at the Broken Lands
> before the year ends. Validate and simulate it, then export it.

The AI works in a **draft**: it starts one, edits it a few changes at a time, checks it, plays it,
and exports it when everything passes.

## Step 5: Open it in the Creator

1. The AI's export gives you JSON and a filename (like `my-scenario.json`). Save the JSON in a file
   with that name. Ask the AI to save it for you if it can write files.
2. Open the [Creator](https://chessmess.github.io/UltimateDarkTower/creator/) and click
   **Import**, then pick the file.
3. The graph appears on the canvas, laid out automatically. Click **Save** to keep it in the
   Creator's library.

## Good to know

- **Drafts are temporary.** They live in the server's memory for 2 hours and disappear if Claude
  restarts. Export anything you want to keep.
- **The test playthrough takes the default choice every time.** It proves the scenario ends, not
  that every branch works. Try battles and dungeons yourself with **Simulator** in the Creator.
- **No tower needed** for any of this. The same server also controls a real tower over Bluetooth,
  if you have one; see the [MCP server README](../../apps/mcp-server/README.md).

## Troubleshooting

| What you see                            | What to do                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The AI says it has no `creator_*` tools | Fully quit and reopen the app. In Claude Desktop, make sure you're in **Chats**, not **Code**. Check the config file is valid JSON (a missing comma breaks it silently). |
| Mac: tools never appear after a restart | Use the full `npx` path and the `env` block from Step 2.4.                                                                                                               |
| "draft ... unknown" or "expired"        | The draft timed out or Claude restarted. Ask the AI to start again, or to load your exported JSON with `creator_load_scenario`.                                          |
| Import in the Creator refuses the file  | Make sure the file holds only the scenario JSON (it starts with `{` and has `"schemaVersion": "0.5.0"`), not the AI's whole reply.                                       |
| Still stuck                             | Read the server log. Claude Desktop on Mac: `~/Library/Logs/Claude/mcp-server-return-to-dark-tower.log`. On Windows: `%APPDATA%\Claude\logs\`.                           |

## For AI assistants following this guide

- Edit the user's config file by **merging** the `return-to-dark-tower` entry into
  `mcpServers`; never overwrite other entries. Back the file up first.
- On macOS, prefer the absolute `npx` path from `which npx` plus `env.PATH`, since GUI apps don't
  inherit the shell's `PATH`.
- You can't restart the app the user is talking to you in; ask them to.
- After connecting, read the scenario format with `creator_get_doc` (`node-catalog`, `example`,
  `schema`). In Claude Desktop the `udt-creator://` resources may not be readable by you directly;
  the tool returns the same documents.
- Use real ids from `creator_list_reference`, and build only with node kinds the node catalog marks
  **Implemented**. More detail: [Designing scenarios with an AI](ai-authoring.md).
