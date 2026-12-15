---
'mcp-server-return-to-dark-tower': minor
'@udtc/adapters': minor
'@udtc/creator': patch
---

Build scenarios end to end with an AI. New tools keep a scenario **draft** on the server: `creator_new_scenario` (minimal valid scenario or a copy of the example), `creator_load_scenario`, `creator_get_scenario` (whole draft or a JSON Pointer), `creator_patch_scenario` (atomic JSON Patch, then dungeon rooms re-synced like the Creator, returning the new validation) and `creator_export_scenario` (refused until it validates). `creator_validate` and `creator_simulate` accept a `draftId` or a whole document. Drafts expire after 2 hours unused, at most 20 are kept, and a restart loses them. A `design_scenario` prompt walks through the loop. HTTP requests may now be up to 8 MiB, for scenarios with embedded art. The Creator's Import now auto-lays out a scenario when any node lacks a position, not only when none has one, so AI-added nodes don't stack in a row.
