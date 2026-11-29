# Review: town phase 4, job D (PR #1075, `claude/town-phase4d`). Opus, high, read-only. About 45 minutes.

high: the town's world, camera and bake are touched; a bug is a misplaced building, a wrong tap or a deploy that bakes the test town.

Read `notes/briefs/rules-common.md` (load first, then show), the PR body (#1075), `docs/ideas/town-districts.md`, the decision
`2026-11-29-town-doubled.md` and job C's review (`REVIEW.md` on `claude/town-phase4c-review`). Review
`git diff origin/main...origin/claude/town-phase4d`. Look hardest at: today's town unchanged (the manifest's name and bytes; every
place where `N` became `TOWN_W`/`TOWN_D`: a width used for a depth or the other way, the camera's bounds, the minimap, seen, rows,
street, the Colosseum's shape, here-net's positions shared with other players); `TOWN_DOUBLED` never baked or reachable in a deploy
(vite.config, bake-town, the workflows, `?towndouble` on a build without it); the test switches staying test-only; the e2e and @perf
checks measuring what they claim. Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not
reached) on `claude/town-phase4d-review`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes,
no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
