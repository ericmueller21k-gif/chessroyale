# Delta review: #1155 (1 v 1 fair play on real games) after its review fixes. Read-only. Opus, xhigh. About 40 minutes

The review: `git fetch origin review/anticheat-real-games:refs/remotes/origin/review/anticheat-real-games && git show
origin/review/anticheat-real-games:review.md` (M1, M2, S1-S6, nits at cdaf6901). The fixes: `git diff cdaf6901..ec343d0e` on
`claude/anticheat-real-games` (main merged after: 5edb6e6c). PR body "Review fixes": `gh api repos/ericmueller21k-gif/chessroyale/pulls/1155 --jq .body`.
Check each holds with a test that fails without it (revert-probe M1, M2, S2, S3): the lock doubling `second.review`; anchored games only
toward the 2nd/3rd watch (and the main check unchanged); the deep check's numbers within range; `null` bars with no path to a flag; the
review page shows the new readings and sorts by the strongest reason; the anchored re-read's numbers follow (103 improvers, none at watch)
and no shard, plan or label file entered this branch since cdaf6901 (`git log -p cdaf6901..5edb6e6c --stat` for any data file). New
regressions from this round only. ≤ one page `review.md` on orphan branch `review/anticheat-real-games-delta`. Commits end only with
`Claude-Session: <your session URL>`. American English.
