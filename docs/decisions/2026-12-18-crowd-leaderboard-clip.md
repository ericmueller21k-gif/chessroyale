# The crowd's Leaderboard sheet under its clip (Dec 18)

- #1490 rounded the crowd's mini tower foot with `clip-path` on a phone. A clip-path clips every child, a fixed one too, and the full
  Leaderboard sheet (`LeaderboardSheet`) opens inside `MiniTower`: it showed as a strip at the screen's foot, under the board.
- Main's full run (`e2e/profile.spec.ts`, "in a match: a bot's name…") caught it; #1490's own run didn't include that spec.
- The fix (director's call, the least code): the clip is off while the sheet shows (`.mini-tower:has(.tower-overlay)`). Nothing else moves.
