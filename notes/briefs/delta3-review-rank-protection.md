# Delta 3 review: Rank Protection (#1143) fitted to the final AntiCheat. Read-only. Opus, xhigh. About 40 minutes

`claude/rank-protection` at e76307d8: `6ce337a3` merges #1139 (`claude/anticheat-unify` at 8d123d9e) into it, then `4093d1d5` and `e76307d8`.
The brief it followed: `notes/briefs/rank-protection-after-anticheat.md` on `claude/director-notes`; the PR body's "Fitted to the final
AntiCheat" section (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1143 --jq .body`, or `notes/pr-body.md` on the branch). The
AntiCheat delta review's "Rank Protection" section said what had to change: `git fetch origin review/anticheat-unify-delta && git show
FETCH_HEAD:review.md`. Check: the merge resolution (`git show 6ce337a3` with `--cc`, against both parents): #1139's `closePool` taken
whole, `listOwed` still in `setCase`'s batch, one index, nothing of either side lost (diff the merged files against each parent); the
crowd's `pooledThen` drop pays a released victim exactly once (no double pay with any release path, 1 v 1's rule unchanged); the cap
tests fail without the cap (probe); the no-wait pool rule and Rank Protection's rated-games count in the queue together (a pooled new
account, a resident, new-meets-new). New regressions from this round only. ≤ one page `review.md` on orphan branch
`review/rank-protection-delta3`. Commits end only with `Claude-Session: <your session URL>`. American English.
