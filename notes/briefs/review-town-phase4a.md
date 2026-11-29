# Review: town phase 4, first job (PR #1066, `claude/town-phase4`). Opus, high, read-only. About 40 minutes.

Read `notes/briefs/rules-common.md`, `DESIGN.md` phase 4 on `origin/claude/town-architecture`, the PR body (#1066) and
`docs/ideas/town-districts.md` on the branch. Review `git diff origin/main...origin/claude/town-phase4`. Look hardest at the grid
(`town/grid.ts`): nothing in view ever left out (every camera heading, zoom, the edges and wrap of the world, a lost context, a resize,
the statues' close-up, rooms, the Colosseum), nothing drawn twice, figures always listed, the sort order unchanged where it mattered
(the new tie rule: two things at one depth in the order made: can it flicker as the reach changes?); the sight lines as windows (a join
clearing only the last two: can a stale square stay seen?); phase 3's nits done as asked. Write `REVIEW.md` (blockers, should-fix, nits
with file:line and a failing case; Checked; Not reached) on `claude/town-phase4-review`; commit AND push with `.done` (`git add -f`),
check `git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
