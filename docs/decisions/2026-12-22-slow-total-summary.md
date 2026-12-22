# The slow total reads all of its games

Ranked 1 v 1's slow total counts the newest 30 games of the last 90 days. A game's moves and checks are cleared after 30 days, and
each cleared game now leaves a small summary for the total to read.

- **What's kept:** each side's counted moves as weights in the evidence, sorted by size. No moves, times or engine numbers.
- **How long:** 90 days from the game (`slow.days`). A deleted account's side goes at once from a cleared game's summary. Of a
  game still whole, it goes when that game is cleared.
- **Why not keep whole games for 90 days:** about ten times the storage (4.8 KB a game, 0.4 KB for a summary), and everyone's moves would
  be kept three times as long.
- **The download leaves it out,** as it does the check it's made from; the privacy page says what is kept and for how long.
- **No bar moved.** `reports/anticheat-slow.md`, "Games spread over 90 days", has the rerun.
