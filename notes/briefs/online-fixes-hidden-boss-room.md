# Brief: #1194's red e2e: the God King's words over the chat in the Hidden Boss's room

Model Opus, effort xhigh (#1194 is the online judges: fair play and scoring; full lane). Read `notes/briefs/rules-common.md` first.
PR #1194, branch `claude/online-audit-fixes`, head `121fa66c` (push there; merge main in if behind, never rebase or force-push).
A delta review (read-only) is running on the same head at the same time; keep your change to this failure.

`e2e/hidden-boss-room.spec.ts:111` failed on desktop twice (first try and retry) in shard 14:
https://github.com/ericmueller21k-gif/chessroyale/actions/runs/47173509687/job/144506313055 (end of the log). Line 240's guard
`__gkOver` caught the God King's lines ("dk-mate-art: I sense a tremendous power within this foe." four times; on the retry "This is no
ordinary boss. Trust your own moves." twice) drawn over the chat or a teammate. The same spec passed on main 75dc75ca (main's full run).
1. Reproduce it locally on the desktop project from the PR's head (under the shared e2e lock), then on main, to confirm it's the PR's.
2. Find why: what in #1194 (judging, the shared queue's timing, the verdicts) changes when or where his lines show, or how many show.
   Fix the cause in the app or the PR's code. This spec's check is one of Eric's guards (nothing over anything): never loosen it.
3. If it also fails on main, stop and report: it's not #1194's, and the director handles it separately.
Prove it: the test 10 times on desktop (`--repeat-each 10`), typecheck, the unit tests you touch. Push, add a short "since review 4"
line to `notes/pr-body-online-audit.md` on `claude/director-notes`, report in a few lines. Don't open PRs or wait on CI.
