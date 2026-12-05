# Rank Protection: the delta review's two (Dec 2, 2026)

The delta review of #1143 (branch `review/rank-protection-delta`, `review.md`) found two things; the brief is
`notes/briefs/rank-protection-fixes2.md`.

1. **A deleted account's side of its slim games.** Its rank points and its part of `pre` now go as a game is slimmed
   (`purgeDuelGames`), and at once for games already slim (`rankedErase`), as a deleted account's results lose their rating and rank
   points. **Call:** the game's id and times stay, because they're the live opponent's own record (their profile, color history and
   download), as a 50 v 50's other results keep their lobby and time. A whole game keeps the deleted side's numbers until it's slimmed,
   so fair play's checks of the opponent still have them. Rank Protection lists a kept case's opponents before the clear.
2. **The flat 50 for a placement loss could be farmed.** It now scales with the game's odds: core `placementBack`, 2 × `placementLoss`
   (100) × the loser's expected score from `pre`, at most 100. **Call:** exact Glicko-1 in SQL (`pow`, `sqrt`), not bands: D1 lists
   SQLite's math functions, and `wrangler d1 execute --local` ran them. Five placements lost by a 1500 newcomer to a 2300 now give back
   10 to 32 against a cost of 55 to 116 by the partner's deviation (60 to 350; the flat 50 gave back 250). The sim's points back moved (busy queue, on: 140,549 → 122,388).
