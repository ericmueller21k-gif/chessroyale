# Why town.spec and solo.spec slowed (the Nov 30 bloat sweep, H1). Opus, medium. Read-only first, about 45 minutes.

medium: a small investigation; a fix PR only if the cause is a per-test cost in the test build.

Read `notes/briefs/rules-common.md`, `notes/pipeline-audit-2026-11-30.md` (N2, H1) on `claude/director-notes`, and `docs/areas/ops.md` ("CI e2e").
town.spec went 780 → 1,227 s per main run (phone 574 → 846, desktop 207 → 381) for one more test; solo.spec 189 → 262 s with the same two
tests. The audit's candidates: town phase 4's loading by district waiting longer per test, or the e2e build baking the doubled test town
(`TOWN_DOUBLED=1` in CI since Nov 29) so every town test loads the bigger manifest. One more lead: the "tables full" test (town.spec:1153)
timed out once on main today with every step about 3 s (software WebGL), and the spec goes to `/town` with no `?sky`, so its cost may
depend on the clock (night lights, the dawn blend). Measure: town.spec and solo.spec locally at 5134b2e and at main, per test, and what
each waits on. If the cause is a per-test cost the tests don't need (the doubled town where a test doesn't ask for it, a clock-dependent
sky), fix it on branch `claude/town-spec-speed` (targeted lane; frame budgets only if the drawing changes) with a PR body in
`.pr-body.md`; else write the finding in `notes/town-spec-slowdown.md` on `claude/director-notes`. Push `.done` on whichever branch, check
`git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
