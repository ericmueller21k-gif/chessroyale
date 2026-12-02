# Delta review: #1136 (payments PR 7) after its review fixes. Read-only. Opus, xhigh. About 45 minutes

The review (`git fetch origin review/payments-pr7 && git show FETCH_HEAD:review.md`) found M1-M3, m1-m3 and n1 at 205c8397. The fixes
are `git diff 205c8397..c8de4aea` on `claude/payments-pr7` (PR body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1136 --jq .body`).
Check: each finding fixed with a test that fails without it (revert-probe M1, M2 and M3); the order number can't be turned back into the
ledger `ref` or the buyer, and support can still find an order by it; the screen can't show a price the server won't charge; guests'
coin line and Purchases greyed, never hidden; stored data safe; new regressions from this round only. Don't reopen settled calls.
≤ half a page `review.md` on orphan branch `review/payments-pr7-delta`. Commits end with only `Claude-Session: <your session URL>`.
American English.
