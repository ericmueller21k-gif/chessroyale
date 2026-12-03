# The duel-detection test's cost, at its cause (Dec 3 bloat sweep, H1)

notes/pipeline-audit-2026-12-03.md, N1: `packages/server/test/fairplay-duel-detection.test.ts` runs 235-324 s on CI alone (next file 36 s),
and is the unit job's long pole. Six tests take 155 s locally; each plays 30+ games through the real SQL path at about 1.4 s a settle.
The question that matters beyond CI: does each settle re-read and re-score the player's whole window (the slow total, newest 30 games of
90 days, #1190)? If so, the server pays that on every ranked 1 v 1 game in production.

Agent `fairplay`. Effort xhigh (fair play). Branch `claude/duel-detection-cost` from main. Read CLAUDE.md, notes/briefs/rules-common.md
(PR body at most 40 lines; decision note at most 10 lines), docs/areas/fairplay.md.
1. Profile one settle (test and production paths). Report where the time goes, with numbers.
2. If detection re-scores the window per game: keep each game's score once and update the total incrementally (fix the cause; same results
   bit for bit: prove it with the existing tests and one comparison over a recorded or simulated history). Full lane then.
3. If the cost is the test's own setup: build the 30-game history once per `describe` (`beforeAll`) and play only the games under test.
   Targeted lane then.
Don't weaken any assertion. Proof: typecheck, the fairplay unit tests (time before and after), no e2e needed unless a path changes. Push at
each real step; write `notes/pr-body-duel-detection-cost.md` on your branch; report in 5 lines with the before/after times and which
case it was. Don't open the PR. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
