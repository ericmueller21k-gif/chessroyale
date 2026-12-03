# #1194 round 6: delta review 4's fixes (Dec 3)

PR #1194, branch claude/online-audit-fixes, head fd35053b. The review: orphan branch review/online-audit-fixes-delta4 (9be12e8e),
REVIEW.md and probes/ (8 tests, P1-P6, T1-T2). Verdict FIX. Effort xhigh (fair play, scoring), full lane. Read CLAUDE.md, the review,
docs/decisions/2026-12-03-judges-delta3-fixes.md, docs/areas/engine.md.

Fix at the cause (CLAUDE.md, Nov 13: fix the cause, not add a checker):
1. **B1 (blocker): one list of a job's moves.** Today the board (`baseBoard`'s `expectedAfter`) and the request (`verdictMoves`) are two
   lists, and this PR let them differ, so `verdictBoard` fills a liar's phantom move from a judge's board. Make one function (e.g.
   `jobMoves(job, report)`) that both use, as the review lays out; `baseBoard` drops any other move a report lists. `verdictBoard` takes
   from the template only picks and bots' picks the server left out, never above the server's best. The boss power's allowed search beyond
   the top 8: your call as engine lane; record it. P1-P5 become tests; `judge.test.ts:127-133` checks the board drops padding too.
2. **M1 (major): requests fit the shared queue, not just an idle container.** Bound a split request's container time well under half
   the 12 s deadline so two grouped requests fit (the review's `groupNodes` idea or `fullGroups` 1: pick, measure, record); send the
   owed audit after the round's judging settles (or at per-board nodes) so it never queues ahead of the round's audit; send a request's
   groups together. T1 and T2 become tests.
3. **m2 = the root cause of M1 not being seen: give the shared fake a clock and one queue** (`engine-fake.ts`: each search costs time by
   its nodes, `serverJudgeAt`'s 12 s across groups), used by at least the judges tests, so a timing rule of the container can't hide
   again. This is the same gap as round 4's (the fake didn't model the container), one level down: write it in .claude/LESSONS.md as one
   rule (a fake of the engine container models its limits: moves, time and queue) and in docs/history/lessons.md.
4. **m1:** say the worst case (three searches a count) in engine.md and ops.md; the tie's bots' picks go to neither judge (draw them
   from the verdict's own numbers, `judgeBotPicks` on the server's top). n1-n3: correct the docs; anchor = a move both boards carry.
5. Update the note (or add docs/decisions/2026-12-03-judges-delta4-fixes.md), engine.md, ops.md, and the PR body's new section
   ("Delta review 4 fixes") in notes/pr-body-online-audit.md on claude/director-notes.

Proof: typecheck, the touched packages' unit tests, the probes as tests, a mutation per fix (one each, short). No sim marathons: one
judges sim run at one setting if a number in the docs depends on it. Push at each real step; report in 5 lines with the new head. Don't
open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
