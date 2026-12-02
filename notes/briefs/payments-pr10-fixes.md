# Payments PR 10 (#1151): the review's fixes. Opus, xhigh (money; full lane). About 1 h

Branch `claude/payments-pr10` (head 13af6feb; `git fetch origin claude/payments-pr10 claude/payments-pr9 main`, merge
origin/claude/payments-pr9 first, and origin/main too if #1142 has landed). The review: `git fetch origin review/payments-pr10 && git show
FETCH_HEAD:review.md`. Read CLAUDE.md and `docs/areas/payments.md`. Fix, each with a test that fails without it:
1. **(must)** Refund everything counts once whatever the timing: the review's way (a `claimall:<ref>` key of the account's newest
   credited purchase, whatever its status, inserted once and guarding `holdCount`, in the first successful claim's batch). Add the
   interleaved probe (press B starts inside A's first `send`) as a test.
2. Lift hold's and Reopen's log details carry the day, not the minute (or are blanked on erase): the deleted-account test checks it.
3. The admin log row for Refund everything is written in the first claim's batch (it can be the key row from 1), so a cut-off request
   still names the admin.
Nits: 4 (the deleted kept sale's confirm doesn't say it counts), 5 (show the time or "before" on the reopen date), 6 (a test for Reopen's
write-guard keep-days clause), 7 (write down in payments.md and the decision that a reopened account sees the 1st chargeback's message
after its 2nd, if that's right, or fix it), 8 (one line in docs/areas/ops.md).
Update the decision note and `docs/areas/payments.md`. Typecheck + the payments, purchases, refunds and account-data tests; the admin e2e
check if your change touches the page. Push at each real step. Then update `notes/pr-body.md` (add a "Review fixes" section, the checks
changed old → new) and push; end with a four-line report. Don't open a PR or wait on CI. Commits end only with
`Claude-Session: <your session URL>`. American English.
