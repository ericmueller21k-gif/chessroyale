# Delta review: payments PR 10 (#1151) after its review fixes. Read-only. Opus, xhigh. About 30 minutes

The review (`git fetch origin review/payments-pr10 && git show FETCH_HEAD:review.md`) found 1 must, 2 should, 5 nits at 13af6feb. The
fixes: `git diff 13af6feb..e57264d1` on `claude/payments-pr10` (then main merged in: 2e2de628; PR 9 #1142 is on main now). PR body:
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1151 --jq .body` ("Review fixes"). Check each fix holds, with a test that fails without
it (revert-probe 1, 2, 3 and 6): the `claimall:<ref>` key and its unique `op_id` under every interleaving you can build (two presses, a
retry after a cut-off, a new purchase between presses, a deleted account), the log row written in the first refund's batch, the day-only
details after deletion (and `op_id` cleared), Reopen's write alone deciding the 90 days. The schema change (`op_id`; pinned columns).
New regressions from this round only. ≤ one page `review.md` on orphan branch `review/payments-pr10-delta`. Commits end only with
`Claude-Session: <your session URL>`. American English.
