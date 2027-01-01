# 1 v 1: an engine on every move is in the silent pool after two games (Jan 1, 2027)

Eric: "all of them should be getting caught as cheating within 2 games", and "just automatically those players should be dumped instantly into
another queue".

- **The rule** compares how likely an engine is to play each move with how likely a person at that level is. Two games in a row past it
  put the player in the silent pool before the third. Three to six games have their own bars.
- **The bar** is at most 1 honest pair of games in 50,000, and as many again for the longer runs together.
- **Counting first choices** was tried first: at the same honest rate it caught 1 in 10 of Stockfish 19's users, against 2 in 3.
- **Won positions count; learned openings don't:** the moves past each game's first eight have to agree.
- **A rating that's too low** was the main way to be wrong: a strong blitz player starting another speed. The results before those two games raise
  the bar, up to a cap.
- **After one game** a player is only noticed: our server reads their next games first. Their next search may take up to 30 seconds longer,
  unseen. Our program now asks for work every 10 seconds, not 30: about 35,000 requests a day instead of 12,000.
- The digest counts who this rule moves.

Numbers and limits: `docs/areas/fairplay.md`. The scripts: `packages/sim/scripts/anticheat-real/FIRST-GAMES.md`.
