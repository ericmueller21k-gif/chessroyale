# The 1 v 1 search: a puzzle board and one row of buttons (Dec 17, 2026)

Eric: "Underneath, a small chessboard that has puzzles with difficulty ratings… one line of buttons: Cancel, a back button, your inventory
or profile, and… 'Random boss fight'… you only get the next one if you complete that one."

Calls made:
- **Puzzles:** 100 from the Lichess puzzle database (CC0), 20 per star, at most 4 of your moves. Stars from the rating: under 1000, 1400,
  1800, 2200 (`SEARCH_PUZZLES`). Any checkmate counts, as on Lichess. Next: random, unsolved on this device first.
- **Wrong move:** it stays 0.7 s with its square red (the Last Stand's mark), then it's taken back.
- **Locker** over Profile: Eric's "so people can look at their stuff".
- **Random boss fight** is played but never recorded (no XP, tokens, result or kept game), so one a found game cuts off is never a loss.
- **Expanding the search:** the server widens by itself, so Keep waiting went; the line says "Expanding the search…".
- **Town tables** share `searchStage` but keep their older stage.
- **The versus moment** keeps the search's frame (the row greyed), so the pawns don't move.
- **Cancel cut off at ~1700 × 1280:** not reproduced in the scene. The new stage is exactly the window's height with the row inside
  (the old one a `min-height`), and an e2e check holds the row in view at 1366 × 768, 1920 × 1080 and 1700 × 1280.
