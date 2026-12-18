# The crowd's Leaderboard sheet under its clip (Dec 18)

- #1490 rounded the crowd's mini tower foot with `clip-path` on a phone. A clip-path clips every child, a fixed one too, and the full
  Leaderboard sheet (`LeaderboardSheet`) opens inside `MiniTower`: it showed as a strip at the screen's foot, under the board.
- Main's full run (`e2e/profile.spec.ts`, "in a match: a bot's name…") caught it; #1490's own run didn't include that spec.
- The fix (director's call, the least code): the clip is off while the sheet shows (`.mini-tower:has(.tower-overlay)`). Nothing else moves.
- The same PR (#1490) also made « » 40 px tall in a 50 v 50, and the middle box's content spilled 8 px
  (`e2e/crowd-play.spec.ts:117`, "the scoreboard never moves", on main). « » keep their 32 px box now, with a 40 px tap box around it
  (`::after`), as #1490 already did for the power-ups.
