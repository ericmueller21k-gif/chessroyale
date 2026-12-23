# Auto chess: a bot or a player (Dec 23)

Eric looked at the drawing: "the drawing is fine as it is" (as the director passed it on), so it is built as drawn.

- **1 v 1's search stage, reused:** the same pawns, puzzle and row of buttons. The puzzle shows before a search too, so nothing moves when one begins.
- **Play a bot during a search** leaves the queue first, then starts. If a match was found at that moment, the other player goes back to searching.
- **Why a search was refused** shows under "Opponent" and takes no room, so the puzzle under it stays put.
- **An idle player** sees "Tap anything to stay in the game." where the game's short messages show, and any tap or key counts.
- Only admins see any of this until `AUTOCHESS_PVP.live` is on.
