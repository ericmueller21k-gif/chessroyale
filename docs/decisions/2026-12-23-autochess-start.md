# Auto chess: a bot or a player (Dec 23)

Eric saw the drawing and is fine with it (the director passed that on), so it is built as drawn.

- **1 v 1's search stage, reused:** the same pawns, puzzle and row of buttons. The puzzle shows before a search too, so nothing moves when one begins.
- **Play a bot during a search** leaves the queue first, then starts. If a match was found at that moment, the other player goes back to searching.
- **Why a search was refused** shows under "Opponent" and takes no room, so the puzzle under it stays put.
- **An idle player** sees "Tap anything to stay in the game." where the game's short messages show, and any tap or key counts.
- **Nobody is stuck on "Opponent found…":** after 4 s Back works, and the other player searches again at once.
- **Leave always reaches the server,** later if the connection is down, so the other player isn't left waiting out the 60 s.
- Only admins see any of this until `AUTOCHESS_PVP.live` is on.
