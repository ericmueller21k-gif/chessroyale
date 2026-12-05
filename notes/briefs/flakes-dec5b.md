# Two flakes on PR runs (Dec 5, 05:45): find each cause, fix it where it lives

Opus, effort medium. Read CLAUDE.md ("Fix the cause, not add a checker"; never loosen, skip or retry-wrap a test).

1. **#1255 (solo coins, branch claude/solo-coins-small, head 2f2cc85b), e2e run 47483619249:** `e2e/crate-banner.spec.ts:15` (phone) passed only on
   retry. Failed at helpers.ts:1300, `expectOpeningStart`: "the item's rise begins in its box at 6582 ms: {x: -3723.4, rise: {y: 352, top: 416,
   bottom: 566}, shown: true}". The PR doesn't touch crates (only a comment in e2e/helpers.ts), so this is likely a crate-opening bug or a
   test-frame race on main: find it in the trace (the shard's e2e-report artifact) and fix the cause on a new branch
   `claude/flake-crate-rise` from main.
2. **#1257 (banners + lines, branch claude/folio-banner-lines, head 790db2c4), e2e run 47484413809:** `e2e/profile.spec.ts:452` (phone) passed only on
   retry. At profile.spec.ts:475 the town's `__townRide().you` never equaled {ride: "riding-chirp", color: "red", ready: true} within 20 s.
   This PR changes the town (world.ts pickLines, said.ts), the banner font's load (now after `load`), and FightBanner. Decide from the trace
   whether this PR causes it. If it does, fix it on the PR's branch (commits on top, no rebase). If not, fix it on `claude/flake-town-ride`
   from main.

For each: the cause named with the trace's evidence, the fix, the spec repeated (`--repeat-each 10 --retries 0`) under the e2e lock with 0 fails.
A PR body file per new branch in notes/ (pr-body-flake-crate-rise.md / pr-body-flake-town-ride.md) on claude/director-notes. Push and report.
