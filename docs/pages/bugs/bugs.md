# Bugs in the official app

The bugs we've found in the official app, version 1.3.9, easiest to reproduce first. Add new ones as they turn
up. The numbers follow that order.

Every bug here was seen in the official app by following its steps, from a fresh start and without edited
saves.

## Starting a game from a seed

Most steps below begin with a seed. To use one: tap **Start New Game**, connect and calibrate the tower, then
on the Cooperative / Competitive screen tap **Use Seed**, type the seed and start the game. Seeds can be typed
in small letters or capitals, with or without the dashes.

## The list

| Ease          | #   | Bug                                                          | Effect on a game                |
| ------------- | --- | ------------------------------------------------------------ | ------------------------------- |
| A few minutes | 1   | The expansion screen shows the core game's logo in Ukrainian | None: looks only                |
| A few minutes | 2   | A typed seed with both expansions is accepted                | Edge case: a mistyped seed only |
| A few minutes | 3   | Adversaries' critical cards aren't marked as critical        | Small; may be meant             |
| A few minutes | 4   | Tomas's hideout "in the South" is placed in the West         | Some: a kingdom twice           |
| One sitting   | 5   | The adversary never attacks with 1, 2 or 3 players           | Big: an easier game             |
| One sitting   | 6   | After a resume, a new companion doesn't help that month      | Small: one help lost            |
| One sitting   | 7   | A penalty that promises Savage strikes gives Ready ones      | Some: too weak                  |
| One sitting   | 8   | Grigor can help twice in one month, then skip the next       | Small; may be meant             |
| Longer        | 9   | Completing Fires Below shows no reward line                  | Small: looks only               |
| Longer        | 10  | Resuming a game set up through the menus misreads its seed   | None you'd notice               |

## A few minutes

### 1. The expansion screen shows the core game's logo in Ukrainian

- **Should happen:** in English, the Core Game tile shows the English logo, as the main menu does.
- **Happens:** it shows the Ukrainian logo.
- **Verified** (2026-12-17), following these steps, on the tablet in English.
- **Steps:**
  1. With the app in English, tap **Start New Game**, then connect and calibrate the tower.
  2. On the Cooperative / Competitive screen, tap **Continue**.
  3. The next screen, Choose Game Mode, shows the Core Game tile with the Ukrainian logo.
- **Seed:** none needed.

![The Choose Game Mode screen, with the Ukrainian logo on the Core Game tile](bug-shots/1-expansion-logo.jpg)

---

### 2. A typed seed with both expansions is accepted

An edge case. The setup screens let you pick only one expansion, so the app never makes a seed with both; this one
only comes from typing a bad seed.

- **Should happen:** the app refuses a seed that names both expansions, as the setup screens do.
- **Happens:** it accepts the seed and plays a game with both. After closing and reopening the app,
  **Continue** hangs on Loading for good, and that game is lost.
- **Verified** (2026-12-17), following these steps, three times with two different seeds.
- **Steps:**
  1. Start a game from the seed.
  2. Drop one skull, so that month 2 starts and the game saves.
  3. Close the app completely (swipe it away), then open it again.
  4. Tap **Continue**, then connect and calibrate the tower. It stays on Loading, with "Seed: Unknown" under
     it.
- **Seed:** `L4A6-AAT9-4R1A` (Gleb, Gravemaw, both expansions, 1 player). `L446-AAT9-4R1A` (Miras) does the
  same.

---

### 3. Adversaries' critical cards aren't marked as critical

- **Should happen:** a critical card is shown with a red border and a "Critical Hit!" banner.
- **Happens:** an adversary's critical card is shown like any other card, with a gold border and no
  banner. Other foes' critical cards are marked. It could be a choice, to make the last battle harder.
- **Verified** (2026-12-17), following these steps, with Ashstrider. The other seven adversaries' critical
  cards lack the critical mark in the data too. Whether Omar points the card out was not tried.
- **Steps:** the cards are dealt in an order that follows the seed, so do exactly this, with no other
  battle first:
  1. Start a game from the seed.
  2. Tap the battle button (bottom right, left-most), choose **Brigands**, tap **Battle**. Pick cards 2 and
     5 (top row). Both are critical: red border, "Critical Hit!". Confirm both and tap **Continue**.
  3. Tap the main goal and hold **Hold to Complete**. Ashstrider emerges.
  4. Battle **Ashstrider**. Pick card 6 first (bottom row, left), then four more.
  5. Card 6 is revealed first: "Place a skull on four buildings in your current kingdom. This card cannot
     be improved." That is Ashstrider's critical card. It has no red border and no banner.
- **Seed:** `LA9A-AAT9-4RWC` (Zaida, Ashstrider, 1 player).

![A Brigands critical card: red border and Critical Hit!](bug-shots/3-brigands-critical.jpg)

![Ashstrider's critical card: no border, no banner](bug-shots/3-ashstrider-critical.jpg)

---

### 4. Tomas's hideout "in the South" is placed in the West

- **Should happen:** with Tomas as ally (without Covenant), his three dungeons are in three different
  kingdoms.
- **Happens:** the South doesn't get one, and the West can get two.
- **Verified** (2026-12-17), following these steps: the three Dungeon Spawn screens showed West, North and
  West.
- **Steps:**
  1. Start a game from the seed. The main goal is Delve the Three Dungeons. Each dungeon's place appears on a
     Dungeon Spawn screen once you complete the one before.
  2. In the opening screens, the first Dungeon Spawn screen puts Tomas's Ruins at Lonelight Hills, marked W.
  3. Tap the dungeon button (the middle of the three, bottom right), choose Tomas's Ruins, and take the torch to the right four times.
     The last room says "You have cleared the ruins." Tap **Continue**.
  4. The second Dungeon Spawn screen puts Tomas's Cave at Broken Lands, marked N.
  5. Enter Tomas's Cave. Take the torch right twice, then up, then right twice, to the Cave Exit. Tap
     **Continue**.
  6. The third Dungeon Spawn screen puts Tomas's Tomb at The Grass Sea, marked W again. No dungeon is in the
     South.
- **Seed:** `L46A-AAT9-4R1A` (Tomas, Gravemaw, 1 player).
- **Also seen:** in the saves of `6J6A-A28Q-AZSM` (Tomas, Empress of Shades, 3 players), the dungeons are at
  The Grass Sea (West), Egan's End (North) and Forest of Shades (East). From the seed, the first should have
  been in the South.

![First Dungeon Spawn: Tomas's Ruins at Lonelight Hills, marked W](bug-shots/4-first-dungeon.jpg)

![Second: Tomas's Cave at Broken Lands, marked N](bug-shots/4-second-dungeon.jpg)

![Third: Tomas's Tomb at The Grass Sea, marked W](bug-shots/4-third-dungeon.jpg)

---

## One sitting

### 5. The adversary never attacks with 1, 2 or 3 players

- **Should happen:** once it's on the board, the adversary destroys a building every 2 or 3 turns.
- **Happens:** with 1, 2 or 3 players, it never does. With 4 players it does.
- **Verified** (2026-12-17 and 18), following these steps with all four seeds:
  - 1, 2 and 3 players: 8 turns after Ashstrider emerged, no attack.
  - 4 players: "Ashstrider rages. Destroy a building in its current kingdom." three times in 8 turns.
- **Steps:**
  1. Start a game from the 1-player seed.
  2. On turn 1, tap the main goal and hold **Hold to Complete**. Ashstrider emerges.
  3. Drop skulls for 8 turns. No turn has an attack.
  4. Do the same with the 4-player seed. "Ashstrider rages. Destroy a building in its current kingdom." comes
     every 2 or 3 turns.
- **Seeds:** all Zaida and Ashstrider, with the same random number:
  - 1 player: `LA9A-AAT9-4RWC`
  - 2 players: `LA9A-A1T9-4RWC`
  - 3 players: `LA9A-A2T9-4RWC`
  - 4 players: `LA9A-A3T9-4RWC`

![With 4 players: Ashstrider rages. Destroy a building in its current kingdom.](bug-shots/5-attack-4-players.jpg)

---

### 6. After a resume, a new companion doesn't help that month

- **Should happen:** a new companion helps once in every month that's left, this month included if it has
  turns left.
- **Happens:** if you closed and resumed the game earlier in the same month, the companion doesn't help until
  next month.
- **Verified** (2026-12-17) with Grigor, following these steps both ways. Without the resume he helped on
  turn 2 of month 2. With it, he didn't help at all in month 2. Other companions (all but Yana, Xyr and
  Berat) appear to also be affected.
- **Steps:**
  1. Start a game from the seed and drop one skull. Month 2 begins.
  2. Close the app completely, open it again, tap **Continue**, and connect and calibrate the tower.
  3. Tap the companion quest, **Recruit Grigor**, and hold **Hold to Complete**.
  4. Drop 6 skulls, to the start of month 3. Grigor never helps.
  5. To compare, repeat without step 2. On the second skull drop Grigor helps: "I ran into one of the servants
     of the Tower… Remove a foe token from the board: Brigands".
- **Seed:** `L45A-AAT9-4R1A` (Nimet, Gravemaw, 1 player).

![Without a resume: Grigor's help in month 2](bug-shots/6-grigor-helps.jpg)

---

### 7. A penalty that promises Savage strikes gives Ready ones

- **Should happen:** failing Gravemaw's Seeds of Savagery quest makes every foe do its Savage strike: a hero is
  hit if a foe of that kind is anywhere in their kingdom.
- **Happens:** the failure screen promises a Savage strike, then every foe does its Ready strike: a hero is
  only hit if a foe of that kind is on or next to their space.
- **Verified** (2026-12-17), following these steps in an unedited game: the Brigands and the Clan of Neuri both
  made their Ready strike. In an older test save with the Brigands made Lethal, they made the Ready strike too.
- **Steps:**
  1. Start a game from the seed. Month 2's adversary quest is Seeds of Savagery, at Hissing Groves.
  2. Don't complete it. Drop 7 skulls: month 2 ends on the 7th.
  3. The Seeds of Savagery screen says "Each foe will do a Savage Strike."
  4. The next screens: "Brigands strike! Each hero loses 1 item if a brigand is on or adjacent to their
     space." and the Clan of Neuri's strike, worded the same way. Those are their Ready strikes. A Savage
     strike says "in their current kingdom".
- **Seed:** `L49A-AAT9-4R1A` (Zaida, Gravemaw, 1 player).

![The failed quest: each foe will do a Savage Strike](bug-shots/7-promise.jpg)

![The next screen: the Brigands' Ready strike, on or adjacent to their space](bug-shots/7-strike.jpg)

---

### 8. Grigor can help twice in one month, then skip the next

- **Should happen:** a companion helps once in each month that's left.
- **Happens:** Grigor's help for one month can come on the last turn of the month before. He then helps twice
  in that month and not at all in the next. It may be meant.
- **Verified** (2026-12-17), following these steps. His help turns follow the seed, so this repeats as long as
  the game isn't closed and resumed.
- **Steps:**
  1. Start a game from the seed and drop one skull. Month 2 begins.
  2. Tap the companion quest, **Recruit Grigor**, and hold **Hold to Complete**. Tap **Continue**.
  3. Drop skulls. On the 2nd, Grigor helps: "I ran into one of the servants of the Tower… Clan of Neuri".
  4. On the 5th, the turn that ends month 2, he helps again ("… Brigands").
  5. Drop 5 more skulls, to the start of month 4. Grigor doesn't help in month 3.
- **Seed:** `L45A-AA9E-CS1A` (Nimet, Gravemaw, 1 player).

![Grigor's second help in month 2, on its last turn](bug-shots/8-grigor-last-turn.jpg)

---

## Longer

### 9. Completing Fires Below shows no reward line

- **Should happen:** a completed quest's screen ends with a line saying what you gained or avoided. Other
  quests like this one have one, such as "The rivers are not set on fire."
- **Happens:** Ashstrider's Fires Below quest shows its title and story, then nothing.
- **Verified** (2026-12-17), following these steps.
- **Steps:**
  1. Start a game from the seed. Month 4's adversary quest is Fires Below, at Ash Hills.
  2. Drop skulls until month 4 begins (12 drops).
  3. Tap the dungeon button (the middle of the three), choose **The Serpent's Skin**. Take the torch down,
     **Continue**, down again, **Continue**, then right, to the Fiery Pit.
  4. Tap **Continue**. The Fires Below screen has no reward line under its story.
- **Seed:** `LA9A-AAU9-4RWC` (Zaida, Ashstrider, 1 player).

![Fires Below completed: no line under the story](bug-shots/9-fires-below.jpg)

---

### 10. Resuming a game set up through the menus misreads its seed

- **Should happen:** after a resume, the app's random choices start again from the game's seed, so the same
  seed played the same way gives the same game.
- **Happens:** a game set up through the menus keeps its seed in capitals, and after a resume the app reads it
  as a different number. Played the same way, it then differs from the same seed typed in with **Use Seed**
  (typed seeds are kept in small letters, so they aren't affected). The choices are still random, so a player
  won't notice in one game.
- **Verified** (2026-12-18), following these steps. Both games matched screen for screen, except for when
  the recruited companion helped. In our games, Letha's help came on turns 3.4, 4.7, 5.1 and 6.3 in the menu game,
  and on 3.3, 4.6, 5.6 and 6.7 in the typed game.
- **Steps:** the menus pick the seed, so yours will differ from ours, and so will your companion.
  1. Tap **Start New Game**, connect and calibrate, then tap **Continue** (not Use Seed). Make any choices
     (we chose the core game, 1 player, Zaida, Ashstrider, Brigands, Clan of Neuri and Mormo) and start.
  2. Open the Game Menu (top right) and note the Game Seed.
  3. Drop one skull. Close the app, reopen it, tap **Continue**, connect, and drop 4 more skulls.
  4. Close and reopen again, tap **Continue**. Complete month 2's companion quest (tap it and hold **Hold to
     Complete**).
  5. Play on, noting every turn in months 3 to 6 on which the new companion helps.
  6. Start a new game with **Use Seed** and the seed from step 2, and repeat steps 3 to 5. The companion helps
     on different turns in at least one month. One month alone can match by chance.
- **Our seed:** `LA9A-AAZK-TKJV`, from the menus. Typing it gives the second game of the pair.

![The Game Menu shows the seed](bug-shots/10-game-seed.jpg)

![Our typed game: Letha helps on turn 3 of month 3](bug-shots/10-letha-typed-3-3.jpg)

![Our menu game: Letha helps on turn 4](bug-shots/10-letha-menu-3-4.jpg)
