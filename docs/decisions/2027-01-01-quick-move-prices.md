# A quick 1 v 1 move is priced at a lower level too, logged only (Jan 1, 2027)

Somebody who copies an engine by hand has no time to on a move made within 3 seconds. So those moves should show the player's own strength.
Our residents' program now also asks Maia how likely a much weaker player is to make each of them, and the side keeps the number (`q`).
**No level, case or result reads it.** It's for the full file, where it stays out of the sum and off the page until it's proven.

- **What was measured** (public Lichess games, August 2026, blitz and rapid, 24 quick moves each): none of 120 real 2200s read as 20 to 1 or
  more a much weaker player, and 44 of 120 real 1400s, read as 2200s, did. Real 1800s and 2200s are too close for it alone.
- **A quick move** took at most 3 seconds with more than a minute on the clock (`FAIRPLAY.duel.quick`). That nobody can copy a move by hand in
  3 seconds is our assumption until the test bench times it.
- **The lower level is 800 under the side's,** the gap it was measured at. A side read below 1800 gets none: the lower level would be past
  Maia's range. A new account reads as 2200, so it gets them.
- **Nothing waits for it.** The numbers are asked for after every price of the side is in, with 5 seconds for all of them (`limitMs`), and saved in
  the same write. If the time runs out, the prices are posted without them. A Maia stuck on one is closed, and the next side gets a fresh one. If it's missing or
  wrong, the side counts as priced as before. An anchored side's second pricing and the deep check's don't ask for it.
- **Cost:** about 1 second more a side (10 real 2200s' sides: 16 quick moves each, 64 ms a move; Maia's part was 3 seconds). At 4 ranked games
  a player a day that is at most about 4,100 seconds of our host a day for 1,000 daily players, about 5% of one processor.
- **Not in it:** which of the good moves was played. The ideas helper found that the stored moves already say it.
- **Before it may count for anything:** the bench's times for copying by hand, and our own honest players' readings from the log.
