# Fixes: fair play's boss and tower results guard (#1088, `claude/fairplay-boss-guard`). Opus, xhigh, alone. About 2 to 3 hours.

xhigh: fair play and D1; a slip flags honest players or misses cheaters.

Read `notes/briefs/rules-common.md`, `.claude/agents/fairplay.md`, the review (`git show origin/claude/fairplay-boss-guard-review:REVIEW.md`),
the PR body (#1088) and its decision note. Work on `claude/fairplay-boss-guard` (check it out from origin; main is merged in). Fix, in the
same PR (the director's calls in brackets):
1. **B1:** the privacy policy's Fair play item (`packages/app/src/screens/Legal.tsx`) names what's now kept (every boss battle's boss,
   strength, floor, result and moves, time; online: who hosted and whether a second device checked; your online strength), why (fair
   play in solo and the tower too), how long (90 days, longer while flagged), and that a flag keeps you off tower leaderboards. Plain
   American English, the policy's own style; follow `docs/areas/accounts.md`'s rule for a new store. The PR body's Player-visible lists it.
2. **S1:** the schedule takes the oldest waiting first (the review's query), the partial index on `(id) WHERE seen IS NULL`; a test with
   more players than one run takes (every one weighed within a few runs).
3. **S2:** [adopt] quick wins count only on battles an honest player of that strength would probably lose (`honestWinChance < 0.5`). Re-run
   the review's rising-quick-share probe: honest flags near 0; engine catches as before. Adjust the e2e case as the review says.
4. **S3:** [adopt] weigh at `max(known, unknownStrength)` unless the strength rests on 5+ judged matches or a 1 v 1 rating with
   `duelGames` games. Re-run the probes (1 or 2 matches; reading 300 low).
5. **S4:** an abandoned Boss alone game (SOLO_ABANDON) writes its loss row too; the solo start (or `markSoloGame`) keeps Boss alone's level.
6. **S5:** [adopt] any person's decision that takes a case out of `pool` starts the closer watch (prefix the reason the same way).
7. **S6:** [tighten, not just report] "Looks human now: Release?" must not be suggested for most partial-engine kinds: also require the
   newest 10 deep-checked (N2), and no more near-best moves than honest players of that strength show (a test from the evidence the pool
   already keeps). Target from the sim: honest and Maia people still suggested in most cases; 20-40% engine, 2nd/3rd choice and blended
   suggested for at most about 10%. Report the new numbers. Put every row the review lists (tower-only engine at 2,000 to 2,400, Boss
   alone only at 2,000 and none, engine past floor 50) in the PR body. The smaller edge for Stockfish's floors waits for real climbs: say so.
8. **S7:** one focused check in an existing solo boss spec: the result post carries `bossLevel` and `players`, and a tower finish its moves.
9. Nits: N1 (count with `poolIds`, page), N2 (in 7), N3 (merge moves `host`), N4 (partial index on `host`), N6 (no double row for a
   resent untimed result), N7 (the sim's two errors). N5: note it in the area page's budget.
Proven by: typecheck; the fair-play, server, core and app unit tests; the migration test; `e2e/fairplay.spec.ts` and the spec you add to,
phone and computer; both sims re-run (their reports updated). Update the decision note and `docs/areas/fairplay.md`. Update `.pr-body.md`
(at most 40 lines; "Changed checks" old → new). Push with `.done` (one line); check `git ls-remote`; stop. No PRs, no comments. Never name
the Hidden Boss in player-facing text. Commits end ONLY with `Claude-Session:` and your link.
