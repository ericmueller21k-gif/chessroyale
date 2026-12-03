# Brief: delta review 5 of #1194 (online judges), round 6's fixes

Model Opus, effort xhigh (fair play, scoring, the engine server). Read-only on the PR's branch. About 30 minutes; no fuzz marathons.
PR #1194, branch `claude/online-audit-fixes`, head `121fa66c`. The last review: orphan branch `review/online-audit-fixes-delta4`
(REVIEW.md, probes P1-P6, T1-T2; findings B1, M1, m1, m2, n1-n3). Round 6's brief: `notes/briefs/online-fixes-round6.md`.
Read CLAUDE.md, `notes/briefs/rules-common.md`, docs/areas/engine.md and the round's decision notes.
1. Is each delta-4 finding fixed at its cause? Run the old probes against the new head; each must pass for the right reason.
2. What did round 6 break or open? Focus on the one move list (`jobMoves`), `verdictBoard`, the shared queue's timing and the fake's clock.
3. Does `packages/sim/scripts/judge-marks.ts` still build (it used the removed `ENGINE_SERVER.fullGroups`)?
Output: REVIEW.md on an orphan branch `review/online-audit-fixes-delta5`, verdict SHIP or FIX with each finding's file:line and probe;
report the verdict in a few lines.
