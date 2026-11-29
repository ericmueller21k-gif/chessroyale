# Review: boss architecture phases 0 (#1077, `claude/boss-phase0`) and 4 (#1078, `claude/boss-phase4`). Opus, high, read-only. About 1 hour.

high: every boss's screen timing and every boss spec; a bug is a moment shown wrong, a turn held too long, or a test that checks less.

Read `notes/briefs/rules-common.md`, the design (`git show origin/claude/boss-architecture:DESIGN.md`, sections 2 b, c, f and 3), each PR's
body (GitHub #1077, #1078) and decision note, and `docs/rules/eric.md`. Review `git diff origin/main...origin/claude/boss-phase0`, then
`...claude/boss-phase4`. Phase 0, hardest: the holds' one sum equals the two old sums for every boss, from the view and from the state
(the server's thinking minimum must not move); `BOSS_UI`'s order equals the old chains' (who wins a shown board, the jolt); first-use
building (a boss's file loaded first through his figure; circular imports); prewarm and reset still reach every boss; the two
player-visible changes the PR names (Sawyer's Saw Swap order, the last-move mark) are right. Phase 4, hardest: no assertion weaker,
no timeout shorter or longer than before, no wait that now passes earlier (a poll that used to need "play" and now takes "none");
the three guard specs' assertions word for word; `pickMove`'s `byName` changes no existing call; `areas.json` maps the harness to
every spec that imports it. Write `REVIEW.md` (per PR: blockers, should-fix, nits with file:line and a failing case; Checked; Not
reached) on a new branch `claude/boss-phase04-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check
`git ls-remote`, stop. No code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and
your link.
