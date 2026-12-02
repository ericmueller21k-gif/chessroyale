# Squads fair play (#1129): its own e2e fails in CI (desktop). Opus, xhigh. Fix the cause, not the test's patience

`e2e/squads.spec.ts:94` "fair play (Dec 2): a real lobby's picks are judged on another player's device…" failed on #1129's head
d790d4e6, `[desktop]`, both tries (run 46796190812, job 143171231229: `gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/143171231229/logs`;
the trace is in the run's artifacts). Two different failures:
- try 1, line 129: the case's match had no move with `counted: true`.
- retry, line 124: a pick `d1c2` written with `gap: null` (expected 2); move, loss, bestExp, crowd matched.
Passed locally for the last helper (2.2 min, phone?). Find why a pick can be written with no gap and why none counted: a race between
the judging device's answer and the result write (`fairHoldMs`, the closing lobby's hold from 96e5f512), a different judging path on
desktop (one top move, no second to measure a gap), or the test reading before the write. If the game can really write a pick with a
missing gap or uncounted, that's a product bug: fix it in the code (with a unit test) and keep the e2e's expectations. Only if the e2e
reads too early, make it wait for the write (poll the case), never loosen what it checks. A delta reviewer is reading the PR at the
same time (`review/anticheat-squads-delta`); if its findings land before you finish, fold in the small ones.
Branch `claude/anticheat-squads` (push there; it's the PR's branch). Run the spec on both projects locally, 3 times each, under the
e2e lock. Typecheck, the Squads fair play units. Update the PR body file `notes/pr-body.md` only if a check changes (old → new).
Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
