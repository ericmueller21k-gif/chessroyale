# Payments PR 10 (#1151): the delta review's two. Opus, xhigh (money; full lane). About 45 minutes

Branch `claude/payments-pr10` (head 2e2de628, main merged; merge origin/main again first). The delta review: `git fetch origin
review/payments-pr10-delta && git show FETCH_HEAD:review.md`. Fix, each with the review's probe as a test that fails without the fix:
1. **An account deleted between a press's read and its first refund** (Refund everything and Refund in full): in that batch, when the
   account is gone, write the log row as `deleted`'s with the day only and no `op_id` (or skip it), and the page doesn't say it counts.
2. **A retry after a cut-off counts again when a purchase was paid and refunded since:** count only when this press's newest claimable
   purchase was paid after the key purchase of the last counted Refund everything, checked inside the batch; this also closes nit 3
   (claimable and the key read together). Keep the decision note's "a purchase paid since makes a new Refund everything count" true.
Nit 4: add `op_id` to `COLUMNS` if that's the pattern for new columns (it never deployed, so either is safe; say which).
Typecheck + payments-admin, account-data, refunds, purchases, schema-fast tests. Push; update `notes/pr-body.md` (a "Delta review" section,
checks changed old → new) and push; four-line report. Don't open a PR or wait on CI. Commits end only with
`Claude-Session: <your session URL>`. American English.
