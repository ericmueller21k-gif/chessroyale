# Delta review: the online Maia raid's checker fixes (#1087). Opus, xhigh, read-only. About 30 minutes.

xhigh: who checks the boss's moves online; this is the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/maia-online-checker-review:REVIEW.md`), the fix brief
(`notes/briefs/maia-online-checker-fixes.md`) and the PR body (#1087). Review only `git diff 6bd33db2 origin/claude/maia-online-checker`
minus the merge of main. Hardest: `bossMovesOver()` is true exactly when his moves are over (never while a move of his can still come:
his child's fall, a boss-kill hold that a Last Stand or a second form follows, Birdie's train ride and what follows it), and false in
every ordinary battle; the "connected only" count can't tell the same device twice or exceed `loaders` connected at once; the new tests
fail without their fix. For S1, S2, P1, N1, N2: fixed, partly, or not, with file:line. Write `DELTA.md` (blockers, should-fix, nits
with file:line and a failing case; Checked) on a new branch `claude/maia-online-checker-delta` from `origin/main`; commit AND push with
`.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Never name the Hidden Boss in player-facing
text. Commits end ONLY with `Claude-Session:` and your link.
