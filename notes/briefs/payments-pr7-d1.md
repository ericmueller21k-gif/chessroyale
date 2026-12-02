# Payments PR 7 (#1136): the delta review's D1 and n1. Opus, xhigh (money). About 30 minutes

Read `git fetch origin review/payments-pr7-delta && git show FETCH_HEAD:review.md`. Branch `claude/payments-pr7` (push there).
- **D1:** in `eraseMoves`' UPDATE, cut `created_at` to its day as `paid_at` is; add the `created_at` window join to `byTime` in
  `purchases.test.ts` so a deleted buyer's order number can't lead back to the `ref` (the review's probe fails without the fix).
- **n1:** `packRows` keeps the app's order, then appends packs only the server sells; a test.
- **D2** goes to PR 8: add it to PR 8's list in `docs/areas/shop.md` (post the cents shown; `recordCheckout` refuses a mismatch; the
  screen reads again).
Typecheck; the purchases and coin-screen tests. Update `notes/pr-body.md` (start from
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1136 --jq .body`). Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 2 lines.
