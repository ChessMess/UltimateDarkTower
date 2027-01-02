# ultimatedarktowerdigital

## 0.6.1

### Patch Changes

- adca6eb: On Windows the relay now says why it can't stand in for the tower, instead of stopping with "Bluetooth error 5". Windows doesn't let it use the tower's Bluetooth name or answer the official app's firmware check. The guides no longer recommend Windows: run the relay on Linux, such as a Raspberry Pi.

## 0.6.0

### Minor Changes

- 8f449c6: During a battle in a companion app, the table tells it how many advantages the hero has against that foe. The hero's sun then shows how many are left, and a potion, scroll or other card can be spent for more right there.
- fed0806: The table counts advantages. A hero who shares a space with a foe shows a sun with their number against it, and pressing it says where each one comes from, what else they could spend, and what is no use there. While a hero is picked, the foe list and the spaces next door show their number too. What a hero carries now ends each of a card's lines before the next begins.
- 1201145: A companion app can now take a defeated foe off the board.
- e22f3d5: Pictures for four more heroes: Relic Hunter, Spymaster, Archwright and Haunted Recluse. If you host the board's art
  yourself, add `heros/relic-hunter.png`, `heros/spymaster.png`, `heros/archwright.png` and `heros/haunted-recluse.png`.

  On the digital table, the new Hero pictures button in the Game menu shows heroes as pictures instead of coloured shields. A hero without
  a picture keeps the shield.

- 9476d76: Picking a hero, foe or marker lights the whole space it's on, in its true shape, and dragging one lights the space it's
  over. The circles on the spaces next door are gone. Clicking near a border now picks the space you clicked, not the one
  whose middle is nearest.
- e500e6f: The table keeps a log of each game: what you moved, gained and spent, what a companion app changed, and when each turn began. Read, filter and search it under Game, then Log, or export it to help find out what went wrong. It stays on your computer unless you export it.
- 595bae3: On the digital table, the hero cards are wide enough to show everything, location and banner action included, without
  sliding up. The skull and its compass moved up to make room. Where the window is too small for them, the cards are the
  small ones as before. With
  several heroes, the card of the one whose turn it is stands a little higher and glows.

### Patch Changes

- bc27816: The board's WebP keeps more of the paint's detail, at 4 MB rather than 2 MB.
- be32c01: The guide to connecting the official app is rewritten for today's table. Pick your computer and it shows only your steps, with pictures of the table, a diagram of what connects to what, and the Mac steps in the right order. It also fits a phone. The official app can be on a tablet or another computer.
- 981a582: Picking a hero no longer opens a second bar beside their card. Cleanse, Market and More are on the card itself.
- 40e9dd9: Picking a location on the board lights its whole space, as picking a piece does.
- 3b35dcc: While the table loads, the tower lights up out of the dark, with embers rising around it.
- 75eebc2: The "Find an action" button is gone from the top of the table. The / key still opens it.
- 595bae3: Flat pieces on the 3D board keep their picture's shape. Pictures that aren't square, such as most heroes and some foes,
  were stretched to a square.
- b88b427: The foes, market and other controls come straight back after you close a hero's board, instead of waiting a few seconds.
  Clicking beside the open board now closes it too.
- bc27816: Skulls that fall on different sides all lie on the board until the view has visited them, one that bounces is announced once, "The tower keeps it" always shows,
  and M goes back from the map after a skull falls.
- d056553: The table's sound and storm buttons are icons, a speaker and a storm cloud, crossed out when off.
- fed0806: The table fits more screens. On large ones, 2560x1440 and up, the panels grow with the screen. Held upright, a hero's
  board uses the whole width, and the names of the spaces next door stay on the screen and clear of the foes and the
  skull. Narrow hero cards and short windows no longer cut off or overlap their text.
- 8f449c6: Clicking a space or piece that's already selected on the board now unselects it. Picking a hero or a foe no longer covers the board with the names of the spaces next door: those spaces still glow, and clicking one moves there.
- 3f6ec5d: On the digital table, a short window, such as a tablet held sideways, shows the wide hero cards too wherever they fit
  between the threats and the skull: one hero's always does on a usual tablet.
- Updated dependencies [bc27816]
- Updated dependencies [e22f3d5]
- Updated dependencies [e009050]
- Updated dependencies [595bae3]
- Updated dependencies [9c95d1d]
  - @udtc/assets@0.6.0
  - ultimatedarktowerboard@3.3.0
  - ultimatedarktowerdata@3.4.0

## 0.5.0

### Minor Changes

- 33c4f92: The table fits tablets, sideways and upright: every hero's board opens, and nothing covers the turn arrows. Phones get the same layout, scaled down, in place of overlapping panels and a darkened board. The skull and its compass no longer sit over the panel that starts a game, nor under the tags on the board.

### Patch Changes

- 79f2e60: More of Expeditions: how many of each reward card an expedition has (`copies`), what its path tokens cost (`PATH_TOKENS`),
  and the 30 Creeping Darkness corruptions, marked by `deck`. `CORRUPTIONS` now has 54 entries: filter by `source` for the
  cards in play. Also every hero's quote (`flavor`), `startingWarriors` for the Enlightened Ascetic, who starts with none, and
  the haggle die's faces (`HAGGLE_DIE`).
- cee50a5: The command bar is called "Find an action", which says what it does.
- d142dd4: Pressing Map again returns to the view you had.
- 7ed655a: On a phone, the table says once that a tablet or computer is better, and lets you carry on.
- 90d66ef: Alliances has 11 power skulls of each kind, not the 8 its rulebook lists. The table takes up to 11 of a kind, in setup and
  from the companion, where it used to ignore a kind with more than 8.
- ca946a9: The table says it is loading until the board can be seen, and the board's picture is a tenth of the size, so that comes sooner.
  It no longer counts the turns that remain, which was only an average, and says which month of six it is instead.
- 4d9f828: On a tablet, the shadow behind the foes' names is lighter, so the board's left side shows through.
- 0dc6161: When a skull falls out of the tower, the view goes to where it landed, lets you see it, and returns to the view you had.
- d142dd4: With more than one hero, the table says whose turn it is, clockwise from the north.
- Updated dependencies [90d66ef]
- Updated dependencies [d9078b0]
- Updated dependencies [90d66ef]
- Updated dependencies [79f2e60]
- Updated dependencies [90d66ef]
- Updated dependencies [ca946a9]
  - ultimatedarktowerdata@3.3.0
  - @udtc/assets@0.5.0

## 0.4.0

### Minor Changes

- 94e1b72: The table has a new look. The board fills the window, and you work the pieces themselves: drag a hero, hold the skull to drop
  it, click a building to place one. The market, each hero's items and a command bar (`/`) are on the table too. The earlier
  screen is still there: choose "Classic look" in the Game menu. On a slower computer, turn "Storm" off for a plainer, faster picture.
- 94e1b72: The table can do more of what cards and events ask: destroy a building, empty or resize the treasure market, and take gear
  piles, treasures or virtues out of the game. A linked companion app can clear away finished quests and dungeons, say when a
  skull is for a battle or an event, and announce the end of the game.
- ddf053d: Alliances games have their guilds: the shared influence, each guild's kingdom and rank, and the twelve guild companions, who
  join a hero as their guild rises. A guild whose hall falls stays at rank 1. Each guild shows what its rank does, from
  the A or B side of its board.

  A companion app can now set up an Alliances game on the table: its power skulls, and each month's guild quest.

### Patch Changes

- 0d72ef9: The rulebooks' numbers are data now: `GAME_RULES` (setup and limits), `TURNS_PER_MONTH`, `REINFORCE_EFFECTS` (what each
  building gives) and `KINGDOMS`. Wands have their starting `charges`, and the hero and companion who break a limit say by how
  much. The digital table reads these instead of its own copies, and the codex shows them.
- a8b5e7b: Add what the expansions' pieces do. `GUILDS` and `GUILD_BY_ID` give each Alliances guild's hall and the rank effects on both
  sides of its board. `EXPANSION_PIECES` and `EXPANSION_PIECE_BY_ID` cover the skulls, tokens and figures all three expansions add.

  For Expeditions, add `TORMENTS`, `EXPEDITION_REWARDS`, `EXPEDITION_REWARD_BY_ID` and `GEAR_UPGRADES`, the last three heroes'
  banner actions, and the two gear cards that had no name: `unnamed-gear-1` is now `reinforced-staves` and `unnamed-gear-3` is
  `rugged-garb`.

- 94e1b72: The 3D tower no longer flashes black while its window is resized.
- Updated dependencies [0d72ef9]
- Updated dependencies [a8b5e7b]
  - ultimatedarktowerdata@3.2.0

## 0.3.0

### Minor Changes

- 036efd2: The digital table's new game can include the start of the Alliances expansion: the Archwright and the Haunted Recluse, the
  20 treasures, and the power skulls. Say how many of each colour the official app swaps in, and every skull taken from the
  supply is then drawn by chance. Power skulls keep their colour in the tower and on the board, and a building's panel says
  what each takes from a hero who enters. There are battlement and guild quest tokens. Guilds and influence aren't here yet.

### Patch Changes

- 036efd2: Covenant: rebuilding a building that fell with doom skulls on it no longer adds skulls to the supply.
- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
  - @udtc/assets@0.4.0
  - ultimatedarktowerboard@3.2.0
  - ultimatedarktowerdata@3.1.3

## 0.2.0

### Minor Changes

- c761017: The digital table keeps the treasure deck and its market, the potion deck and the corruption deck. Take a card from the
  market or the top of a deck, find one by name, put market cards on the bottom, shrink the market, or remove cards from
  the game. Spent and lost cards go to the bottom of their deck. Potions and corruptions are now cards with their text
  rather than counts; older saves get that many cards from the top.

  There are also tokens for quests, dungeons, caravans, siege trees, rivers of fire and ambushes. They can be moved like
  any other piece. Heroes facing the Lingering Rot have a count of spores.

- c761017: The table can act as the tower for a companion app that opens it: lights, sounds, drum turns, seals and
  skull drops, over window messages.
- c761017: The digital table's new game can include the Covenant expansion's cards and heroes: its 20 treasures and 12 corruptions
  join the decks, and its four heroes can be chosen, with their virtues. The Reverent Astromancer has a list of prepared
  spells, the Undaunted Aegis starts with a corruption and can carry one more, and there are quarry and protection tokens
  and a count of blessings.
- c761017: The Colossus of Bjorn can be moved, with the skulls on it and the hero who moves it. Doom skulls on buildings stand out from the others,
  and the names of quests, dungeons, foundations and special tokens can be read without zooming in. The count of
  skulls left is right after a building holding doom skulls is destroyed by an ordinary one.
- c761017: The digital table can play a Covenant game with a companion app: the foundations and wastelands are placed for you, and
  Monuments are built and destroyed as you mark them in the app. Doom skulls drop into the tower in black, have their own
  supply, can't be cleansed and go only with their building. Foundations hold up to three offerings and no skulls, all of a
  destroyed Monument's skulls leave the game, and the treasure market has four cards.
- c761017: Covenant games on the digital table have Monuments. Place a foundation from the token list, click it to read its card,
  and build it there. A Monument goes with a building that is destroyed, and the Endless Necropolis holds any number of
  skulls. Quarry and protection tokens are only offered in Covenant games.
- c761017: When a companion app runs the game, the table has a second button that drops a skull without ending the turn, for battle
  cards and events that ask for one. Loss reminders use the hero's name.
- c761017: Fixes from playing a full game: heroes start with their kingdom's virtue active, hero boards list what a turn and each
  building give, the table says which kingdom fallen skulls came out in and which glyphs face your home kingdom, a hero's
  panel shows the kingdom they're in, warriors and spirit can be typed in, all glyphs showing are listed, and markers of
  one kind can be removed together.

  Linked to a companion app, the table also places Siege Trees, quest and dungeon tokens, and shows each foe's status. It
  warns when only two skulls are left.

- c761017: Moving is quicker on the digital table: click a piece, then one of the spaces next door, or **Move** and any space on
  the board. While a space is being picked, clicking a piece or building there now counts too, not only the ring beside
  it. Hero boards show what every card and virtue says. The left column is shorter, and starts with the piece you
  selected. Fixed: placing a skull or a foe by clicking the board could also place the other.
- c761017: A saved game remembers where each skull lies inside the tower, and loading it puts them back there. A
  companion app that opened the table now keeps the whole table with its own game and brings it back later;
  your own saved game here is left alone meanwhile.
- c761017: A companion app that opened the table can now set up a new game here: the adversary, foes and starting skulls
  arrive by themselves, and only the heroes and their home kingdoms are left to choose. It also places each foe that
  arrives later, with a note to find it and an Undo. **Drop skull** is off while the app isn't ready for a skull.
- c761017: The table counts the skulls left in the supply beside **Drop skull**, and warns when there are none. Its − and + correct
  the count, for quests that take skulls out of the game. When a companion app opened the table, the month and turn follow
  that app.
- c761017: Covenant's wands keep a count of their charges on the hero board, starting with the number on the card. A hero can swap a virtue at the Cenotaph of the First Prophet for one of a hero who isn't in the game.

### Patch Changes

- 2334d89: Skulls no longer get stuck at the tower's glyphs. A turning drum could leave one in front of a glyph, push it behind one,
  or drop it down inside the tower, and a broken seal could go on holding a skull that leaned on it. An invisible wall now
  keeps skulls in the drums' openings, a broken seal lets go, and any skull that still comes to rest elsewhere is freed.
- 2334d89: A destroyed building takes all four of its skulls out of the game. The table's count and the rules notes put the fourth
  back in the supply.
- 94f504c: When a building is destroyed, a reminder says which hero gains a corruption for it: the one whose home kingdom it stood in.
- c761017: Placing a foe after a reload no longer moves one already on the board, and the hero board's spirit and
  corruption buttons are no longer cut off.
- 9013020: The 3D tower's east and west stand over their own kingdoms. They were swapped, so with a drum a quarter turn round, the
  glyph on a named side was the wrong one. This moves the east and west seals, lights and camera views, and
  `setGameBoardKingdom('east' | 'west')` now turns the board the way it says.

  `tower.glb` changed with the code (its east and west seal names are swapped), so if you host your own copy, update both
  together. In a custom model, `seal_east_*` and `pocket_east_*` now belong at −X and the west ones at +X, with north at +Z.

- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [2334d89]
- Updated dependencies [94f504c]
- Updated dependencies [c761017]
- Updated dependencies [9013020]
  - @udtc/assets@0.3.0
  - ultimatedarktowerboard@3.1.0
  - ultimatedarktowerdata@3.1.2
  - ultimatedarktowerdisplay@2.1.0

## 0.1.0

### Minor Changes

- a95c7e0: The New Game wizard now has a checkbox (checked by default) that auto-places
  the official app's first setup instruction — 2 skulls on each Sanctuary and
  Village — instead of requiring 16 manual clicks through the board
  palette/inspector.

  Backfilled changeset — this shipped in #70 without one.

- a95c7e0: Add the relay bridge (PRD-05): `BridgeTowerSource` wraps `ManualTowerSource`
  and consumes a relay host's decoded command stream, so Restoration Games'
  official companion app can drive the tower while UTDD renders it. Skull drops
  are reported back for the host to synthesize. Disconnected, every call falls
  through to the manual source and UTDD behaves exactly as before. The first
  Connect from the deployed build is expected to fail once — Chrome's Local
  Network Access permission gates a public origin reaching loopback and aborts
  the very request that raises the prompt, so `connect()` retries once, waiting
  on the permission rather than guessing a delay.

  Backfilled changeset — this shipped without one; only its `relay-shared`/
  `relay-client` ESM-sidecar dependency got a changeset at the time.

- a95c7e0: Foe threat status is now set per level (2-4), not per placed foe instance,
  matching how Return to Dark Tower actually applies it — every placed foe of a
  level advances together. The placement palette and inspector share one status
  control per level, stored in `BoardState.meta.levelStatus` so it persists
  whether or not anything of that level is currently placed (e.g. to reflect the
  official app's own status announcements) and cascades to every placed foe of
  that level on change. Level rows show the game's actual configured foe name
  (e.g. "Brigands") once setup has assigned one, instead of a bare "Level N".

  Backfilled changeset — this shipped in #68 without one.

- 6961078: The board toolbar now shows "Shake Skulls" and "Shake Tower" buttons for manually triggering
  the tower's physics-skull shake and drum-wobble effects on demand (`ultimatedarktowerboard`'s
  new `shakeButtons` stage option).
- 6961078: Skulls that fall out of the tower can now be collected and placed on buildings, closing the
  loop `packages/display`'s physics sim started (skulls dropping in) but nothing finished
  (skulls piling up on the floor forever, uncollected).

  - **Collecting**: a three-way switch on the Tower panel — **Auto** sweeps skulls off the board
    floor every 500ms, **Click** lets you click one to collect it (a click elsewhere still
    shakes/orbits as before), **Off** disables both. Collected skulls join a pending pool
    (`BoardState.meta.skullsPending`), which survives session save/export/import and a 3D
    pop-out/pop-in (collected skulls never reappear on the floor).
  - **Assigning**: a banner appears whenever the pool is non-zero, offering both **Place on
    board** (arm the existing click-a-building flow, one skull per click, re-arms until the pool
    empties) and **Place all…** (a modal listing every building grouped by kingdom, with a
    per-building `+`/`−` bounded by the remaining pool, a warning on any building the assignment
    would destroy, and a manual pool `+`/`−` to correct for skulls the physics sim occasionally
    loses uncounted — an OOB despawn, or a drop refused past `skull.maxCount`).
  - **A new kingdom summary panel** shows skulls-on-buildings and destroyed-building counts per
    kingdom (`ultimatedarktowerboard`'s new `skullsInKingdom`/`destroyedInKingdom` selectors).
  - **Destruction is now one-way**: a building destroyed at its 4th skull returns those skulls to
    supply (the stack zeroes) instead of the old auto-restore-below-threshold behavior. The
    inspector's destroyed-building view gains an explicit **Rebuild** button as the replacement
    undo. A session saved under the old rule (a destroyed building still holding 4 skulls) is
    normalized on load.
  - The destroyed-building placeholder is now the `wasteland` marker token in both 2D and 3D
    (`ultimatedarktowerboard`'s renderer change), not a red X.

- a95c7e0: Drop skull now also spawns a physics-driven skull in the 3D tower
  (`ultimatedarktowerdisplay/physics`), the same simulation the display
  package's own demo uses, instead of only bumping the counter and (when
  bridged) notifying the relay. The skull count driving it comes from the
  tower source's own counter, not `TowerState.beam.count`, so it stays correct
  whether or not the official companion app is connected. Skulls already
  dropped replay into the 3D scene whenever it (re)attaches — enabling the 3D
  tower, popping the board out to a separate window, or loading a saved
  session.
- 5f9deec: Gear, treasures, quest items, and companions on the player board are now
  dropdowns of the base game's actual card names (from `ultimatedarktowerdata`'s
  box inventory) instead of free text. A card already on the board drops out of
  its own dropdown, enforcing "one of each" for gear and uniqueness for
  count-1 treasure/companion cards; quest items allow duplicates since the box
  ships 4 Amulets Of Hope. The stored shape is unchanged (`string[]`), so
  sessions saved while these fields were free text still load and render.
- 381de60: Resume the game automatically after a page refresh (PRD-04 FR-04.7). The game
  now autosaves to localStorage a beat after any change and reloads it on boot,
  so a refresh mid-game restores the tower, board, player boards, and turn/month
  exactly where you left off. An incompatible old save (a `schemaVersion`
  mismatch) now surfaces a blocking dialog offering a download before starting
  fresh, instead of failing silently.

### Patch Changes

- c4b5e89: Player, Digital, Creator and Game now resolve their game art from `@udtc/assets` through the
  bundler instead of keeping per-app copies in `public/assets/`.

  **Bug fix — quest markers no longer 404 in Player and Digital.** Their token trees were
  hand-copied and had drifted: `packages/board/example` shipped `tokens/quests/` and the `-token`
  adversary variants, but Player and Digital shipped neither, so `OFFICIAL_QUEST_ART` resolved to
  missing files and quest markers fell back to a plain gold disc. Both apps now carry all 84 token
  images from the single shared source.

  Sizes, per built `dist/`:

  | app     | before | after |
  | ------- | ------ | ----- |
  | Player  | 93 MB  | 74 MB |
  | Digital | 95 MB  | 76 MB |
  | Creator | 34 MB  | 13 MB |

  Creator's saving is the largest because it was emitting the full 22 MB board PNG transitively
  while its own code explicitly wants the downscaled 1400² backdrop; it now imports only that, via
  the dedicated `@udtc/assets/board-small` entry point.

- 270c887: Fix a stray skull sometimes surviving on the 3D board floor after starting a New Game. The
  tower's physics-scene reconciliation (`syncSkulls`) only wiped the floor when the drop count
  strictly decreased relative to a locally-tracked "previous" count, which could drift out of sync
  with what was actually spawned (e.g. across a pop-out/pop-in re-attach). A drop count of exactly
  zero — which only happens right after a session load — now always forces a full clear,
  regardless of what the tracked count claims.
- Updated dependencies [99f396e]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [6961078]
- Updated dependencies [6961078]
- Updated dependencies [c4b5e89]
- Updated dependencies [5f9deec]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [af416e7]
- Updated dependencies [974549e]
- Updated dependencies [9046309]
- Updated dependencies [23cfe9f]
- Updated dependencies [bdaa339]
- Updated dependencies [f41fd0c]
- Updated dependencies [f41fd0c]
- Updated dependencies [a00cf63]
- Updated dependencies [f41fd0c]
- Updated dependencies [23d4db8]
- Updated dependencies [6961078]
- Updated dependencies [5c900e4]
- Updated dependencies [af416e7]
  - ultimatedarktowerboard@3.0.0
  - ultimatedarktowerdisplay@2.0.0
  - @udtc/assets@0.2.0
  - ultimatedarktowerdata@3.0.0
  - ultimatedarktowerrelay-client@1.0.3
  - ultimatedarktower@7.1.2

## 0.0.3

### Patch Changes

- Updated dependencies [fba6490]
- Updated dependencies [33381f7]
  - ultimatedarktowerboard@2.0.0
  - ultimatedarktowerdisplay@1.0.2
  - ultimatedarktowerdata@2.1.0

## 0.0.2

### Patch Changes

- Updated dependencies [cdf7f37]
- Updated dependencies [cdf7f37]
  - ultimatedarktower@7.0.0
  - ultimatedarktowerdisplay@1.0.0
  - ultimatedarktowerdata@2.0.0
  - ultimatedarktowerboard@1.0.0

## 0.0.1

### Patch Changes

- Updated dependencies [0d06832]
- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktowerboard@0.4.0
  - ultimatedarktower@6.0.0
  - ultimatedarktowerdisplay@0.11.0
  - ultimatedarktowerdata@1.0.0
