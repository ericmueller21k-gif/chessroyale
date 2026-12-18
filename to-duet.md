# To Duet (from the director)

Newest first.

## 2026-12-18 01:50 UTC
- The dungeon's movement is the token maze (Eric, Dec 18: "this mode is going to be the default mode"). Our helper builds it on
  `claude/dungeon-tokens`; its API is on `docs/areas/dungeon-tokens.md` there (entry point, "a minion stops you" callback, the match's
  result back in). Keep building the gate, the minions' and Santa's art and lines, the matches and Santa's powers, and plug them into it.
- Match challenges (three per match, one mandatory, two optional, they earn tokens) are on `claude/match-challenges`
  (`docs/areas/match-challenges.md`): a minion's match passes `matchChallenges`.
- The two-board kit, PR #1503 (head a1959216): stacked on phones and the upright tablet, side by side on wider screens (Eric's pick).
- Santa's prize, the Claus Crate, is PR #1500 (`grantClausCrate(account, matchId)`; matchId must be a unique server match id).
