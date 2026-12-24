---
'ultimatedarktowerdisplay': minor
'@udtc/assets': minor
'ultimatedarktowerdigital': patch
---

The 3D tower's east and west stand over their own kingdoms. They were swapped, so with a drum a quarter turn round, the
glyph on a named side was the wrong one. This moves the east and west seals, lights and camera views, and
`setGameBoardKingdom('east' | 'west')` now turns the board the way it says.

`tower.glb` changed with the code (its east and west seal names are swapped), so if you host your own copy, update both
together. In a custom model, `seal_east_*` and `pocket_east_*` now belong at −X and the west ones at +X, with north at +Z.
