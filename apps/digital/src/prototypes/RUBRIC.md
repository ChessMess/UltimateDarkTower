# How each version is judged

Same sample game, 1440×860, same script. Out of 10. Written before the versions were designed.

|               | What it asks                                                                                                                                                                                     | How                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| Table first   | How much of the window is the tower and board?                                                                                                                                                   | Measured: share with nothing over it |
| At a glance   | Ten facts, read without a click: month and turn, all heroes' warriors, spirit, corruptions; whose glyph costs; skulls left; skulls to place; threat levels; buildings near falling; who is where | Counted                              |
| Speed         | Clicks for six everyday jobs: drop a skull, move a hero next door, take 1 warrior from a hero not on show, place a skull that fell out, place a foe, read a virtue                               | Counted by a script                  |
| Nothing lost  | Everything today's table can do is still reachable                                                                                                                                               | Checked against a list               |
| Legible       | Smallest text, and contrast                                                                                                                                                                      | Measured                             |
| Smooth        | Frames a second while the camera moves, and long tasks                                                                                                                                           | Measured                             |
| For everybody | Keyboard, focus, reduced motion                                                                                                                                                                  | Checked                              |
| Craft         | One clear look, nothing stray, holds up close                                                                                                                                                    | Judged from screenshots              |
| Wonder        | Would you show a friend?                                                                                                                                                                         | Judged from screenshots              |

## Result

Measured on the sample game at 1440×860 unless it says otherwise. The marks out of 10 are the maker's own.

|                                                          | Today           | 1 War room      | 2 Open table | 3 Living tower         |
| -------------------------------------------------------- | --------------- | --------------- | ------------ | ---------------------- |
| Window that is table                                     | 44%             | 47%             | 68%          | 72%                    |
| Smallest text                                            | 10.6 px         | 14 px           | 14 px        | 14 px                  |
| Text too faint to read, measured on the finished picture | none            | none            | none         | none                   |
| Frames a second, Retina at 1920×1080                     | 100             | 100             | 93           | 70                     |
| Clicks: drop / −1 warrior / place a fallen skull         | 1 / 2 / 2       | 1 / 1 / 2       | 1 / 1 / 1    | 1 hold / 1 / 1         |
| Clicks: move next door / place a foe / read a virtue     | 3 / about 5 / 1 | 2 / about 5 / 1 | 2 / 2 / 1    | 2, or one drag / 2 / 1 |
| Table first                                              | 4               | 5               | 8            | 9                      |
| At a glance                                              | 5               | 9               | 9            | 9                      |
| Speed                                                    | 4               | 6               | 9            | 9                      |
| Nothing lost                                             | 10              | 9               | 9            | 9                      |
| Legible                                                  | 5               | 9               | 9            | 9                      |
| Smooth                                                   | 10              | 10              | 9            | 7                      |
| For everybody                                            | 6               | 8               | 7            | 7                      |
| Craft                                                    | 4               | 7               | 8            | 9                      |
| Wonder                                                   | 2               | 4               | 6            | 9                      |
| **Total of 90**                                          | **50**          | **67**          | **74**       | **77**                 |

A script that checks the game changed counted the clicks in versions 2 and 3, except reading a virtue in version 2.
The rest were counted by hand.

Missing from all three: popping the table out into its own window. The flat 2D map became a look straight down.
Version 3 was also played for five drops with a companion app connected, with a reload in between.

Faint text was measured at 1440×860. Version 3 also has two of the "+" signs too faint at 1100×800, where labels overlap.
Version 3 drops to about 49 frames a second when another heavy 3D window is drawing at the same time.
