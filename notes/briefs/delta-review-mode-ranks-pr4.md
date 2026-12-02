# Delta review: #1116 (mode ranks PR 4, Squads ranks) after its review fixes. Read-only. Opus, xhigh. About 45 minutes

The review (`git fetch origin claude/mode-ranks-pr4-review && git show FETCH_HEAD:review.md`) found S1-S3 and nits. The fixes are
`git diff bc35b3c7..a3ea5362` on `claude/mode-ranks-pr4` (bc35b3c7 merged main in; PR body's "Review fixes" section:
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1116 --jq .body`; brief `notes/briefs/mode-ranks-pr4-fixes.md` on
`claude/director-notes`). Check: S1 (only the rank waits: XP, coins and crates at once; the rank written once, guarded, on a later pass;
a retry can't drop the rank or leave a row waiting forever; the `rank_wait` column's migration, download and deleting), S2, S3, each with
a test that fails without it (revert-probe S1 and S2); the merge of main kept Squads fair play's reward hold (#1129) and guest limits
intact; anything Rank Protection (#1143, not merged) needs from this (the PR body notes `rank_wait`). New regressions from this round
only. ≤ half a page `review.md` on orphan branch `review/mode-ranks-pr4-delta`. Commits end with only `Claude-Session: <your session URL>`.
American English.
