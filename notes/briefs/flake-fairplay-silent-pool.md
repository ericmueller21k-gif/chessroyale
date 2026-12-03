# Brief: fairplay.spec flakes at their cause (bloat sweep H3)

Model Opus, effort high (fair play's e2e; targeted lane, fairplay area). Read `notes/briefs/rules-common.md`, CLAUDE.md ("Fix the cause, not
add a checker"), docs/areas/fairplay.md and .claude/LESSONS.md first. Branch `claude/flake-fairplay-pool` from main. About 45 minutes.

Two flakes in `e2e/fairplay.spec.ts`:
1. **:208, the silent pool in ranked 1 v 1** (Dec 2-3). Red today on #1206 (a PR that doesn't touch matchmaking), log:
   https://github.com/ericmueller21k-gif/chessroyale/actions/runs/47170177929/job/144481866853 (end of the log). Two different failures:
   - first try, line 235: the pooled player's first answer already had a `code` (paired at once) while the honest one's had
     `searching`/`waitedMs`. So p1 was paired before the test's "same rating, never paired" step: with whom (a resident? a leftover
     ticket from another test in the shared server? the bot fallback)? Find it from the server's logic, not by retrying.
   - retry, line 257: `Date.now() - started` was 4,766 ms against `< 4_000`. Read what that wait really is (the matchmaker's batch interval
     plus the answer's way back on a loaded runner) and make the test assert the real condition, not a wall-clock guess, or show why 4 s
     is a real promise and the server misses it.
2. **:207, the boss results guard** (Dec 2): find its failure in main's recent runs (`gh api` check-runs on main, the `result` job lists
   flakes) and treat it the same way.
Fix the cause (app, server or test); never skip, loosen to `toBeLessThan(60_000)`, or add retries. If the cause is in the server's
matchmaking or fair play itself, stop and report before changing it (that's the full lane). Prove it: the spec's two tests 20 times each
on the phone project locally (`--repeat-each 20`, under the shared e2e lock), plus typecheck. Push, write the PR body to
`notes/pr-body-flake-fairplay-pool.md` on `claude/director-notes` (≤ 40 lines), report. Don't open PRs or wait on CI.
