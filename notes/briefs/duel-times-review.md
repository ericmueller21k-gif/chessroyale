# Quick read: the 1 v 1's new times (branch `claude/duel-times`)

Read-only, about 30 minutes, one pass. Push nothing to the branch, don't wait on CI, post nothing on GitHub. Read `CLAUDE.md`,
`docs/areas/ranked.md` and `docs/decisions/2026-12-28-duel-times.md` first, then `git diff origin/main...origin/claude/duel-times`.

Eric's table: both Bullet 1+1; Bullet + Blitz 3+2; both Blitz 5+3; Blitz + Rapid 7+2; both Rapid 10+0; Bullet + Rapid, or nobody votes, 5+3.
One pick alone gives that pick's own time. The Weekly Cup and the Colosseum stay 3+2.

Look for real faults only, each with the input that shows it:
1. Any code that still reads `RANKED_1V1.controls` by place, or takes "first / middle / last", or falls back to `defaultControl` (now 5+3)
   where an unknown or missing stored id used to mean 3+2: history, scoresheets, profile, PGN, admin pages, the server's room, the Cup,
   the Colosseum, sims, the tutorial.
2. Games begun before the deploy and finished after it, and old stored games: do 2+1 and 10+5 still show and count right everywhere?
3. No increment (10+0): clocks at zero, the server's flag-fall, the reconnect hold, "increment 0" treated as missing (`||`, truthiness).
4. The practice players' pace (`scripts/residents/play.ts`): any change at a time WITH an increment? There should be none.
5. Do the changed tests still prove what they proved? The guard test may change only in its labels and 3:00 → 5:00.

Send the director (`@parent`) your findings, worst first, or "nothing found", with what you checked and what you didn't.
