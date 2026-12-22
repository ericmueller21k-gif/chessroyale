# A battle holds more picture memory than its limit (Dec 22)

**Read first:** `git show origin/claude/director-notes:notes/briefs/rules-common.md`, then CLAUDE.md, `docs/areas/battle-tower.md`, `docs/decisions/2026-11-27-town-return.md`.

**Why it matters:** on Nov 27 Eric's phone reloaded the game over memory. The guard is the `@perf` test "memory across two floors on a
slowed phone" in `e2e/battle-tower.spec.ts`: a battle's live canvases must stay under 40 MB. CI doesn't run `@perf` on pushes, so nobody saw it go over.

**What was measured** (by the pawn's helper, main at 552d58686, Chromium 159, two runs): floor 1's battle holds 41.5 and 41.0 MB, and
the second battle reads 53. The limit is 40.

**The job**
1. Run that one test on main (the shared e2e lock, `--trace off`). Say what each battle holds: which canvases, how big, who made them.
2. Find what grew and when: compare with the commit that set the limit. Is something kept that a battle doesn't draw (a champion, a
   preview, a boss's sheets from the floor before)? The second battle's extra ~12 MB is the first suspect: a leak, or just Big Boy's bigger art?
3. Fix the cause with the least code. Never raise the limit to pass. If everything held is truly drawn, stop and report that with the numbers.
4. Nothing on screen may change: no softer picture, no picture arriving late.
5. Show the test red before and green after, and the numbers for each battle.

**Not yours:** the town's ride pictures (PR #1655, branch `claude/pawn-true-size`), and any other `@perf` test.

**Lane:** targeted. Branch `claude/battle-memory-dec22`, from main. A decision note of about five lines, the area page if it changes, the PR body at
`notes/pr-body-battle-memory.md` on `claude/director-notes`. Report the final sha to the director (session_01JuCWRvS8s1R844zXALBNfq); don't open the PR.
