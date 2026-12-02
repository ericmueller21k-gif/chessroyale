# Review: Payments PR 9 (#1142, refunds, item returns, chargebacks, the email path). Read-only. Opus, xhigh. About 90 minutes

Full lane (money, stored data, sign-in). Branch `claude/payments-pr9`; PR 9's own changes are `c8de4aea..origin/claude/payments-pr9`
(the rest is PR 7, #1136, reviewed separately). PR body `gh api repos/ericmueller21k-gif/chessroyale/pulls/1142 --jq .body`. Eric's
answers, the source of truth: `notes/briefs/payments-answers.md` on `claude/director-notes`; the decision note the PR adds.
Check, each with a failing case if wrong: every rule matches Eric's answers word for word in effect (14 days, earned first, unspent
only, opened items stay, 2 item returns for life, the 3rd refund or chargeback starts the 90-day hold, chargebacks never fought and the
2nd closes the account); no way to refund twice, refund more than was paid, refund another account's purchase, or get money back for
coins already spent (races: two taps, two tabs, a refund racing a spend or an item buy); coins first then money, and what happens if
the money step fails (the player must never lose both coins and money, and we must never pay twice); the seam PR 8 swaps for Stripe
holds no Stripe-specific assumption and never sends the ledger `ref`; a closed account really can't sign in by any path and its data
rights (download, delete) still work; guests can't reach any of it; eric.md (nothing hidden, nothing shifts; every Refund row keeps its
height); stored data and migrations; the words players see against Eric's. Revert-probe the two most important guards.
≤ one page `review.md` on orphan branch `review/payments-pr9`, findings ranked with a failing case and a fix each. Commits end with
only `Claude-Session: <your session URL>`. American English.
