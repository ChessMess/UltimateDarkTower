---
'@udtc/engine': minor
'@udtc/adapters': minor
'mcp-server-return-to-dark-tower': minor
---

`creator_simulate` (and the engine's `autoplay()`) now also report what the player was shown: `prompts` lists the `ui.prompt` directives in play order (banners, reveals, and the choices the default inputs answered), the first 50 by default, and `promptCount` gives the total. An AI can now see that an authored banner or message actually appears during play.
