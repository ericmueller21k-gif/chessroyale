# Payments PR 9 (#1142): the review's fixes and Eric's look. Opus, xhigh (money). About 2 hours

Read the review: `git fetch origin review/payments-pr9 && git show FETCH_HEAD:review.md`. Branch `claude/payments-pr9` (the PR's; push
there). Fix 1-9, each with a test that fails without it, plus Eric's ask. The director's calls:
- **Eric, Dec 2: "the Final Fantasy style blue box, that looks a bit goofy for being like on a refund ... keep our normal color scheme
  ... we don't want the blue there."** Every refund-flow moment (Refund?, the refund message with its comment box, Return?, and the
  chargeback notice) uses the app's normal dialog/sheet look and buttons (light and dark mode, the same as the rest of the profile and
  Settings), no FF blue box, no "▶" cursor, no pixel font. That also removes finding 5's doubled labels; still add the e2e check that the
  buttons render in the app's normal font with no doubled text shadow. Keep sizes so nothing shifts (eric.md).
- **1:** a dispute on a purchase already fully refunded records its row and marks it disputed but never counts as a chargeback, never
  starts the hold and never closes the account. We never fight it (Eric): we accept the loss. A part refund's dispute still counts.
- **2:** add the race probe (a spend and a return landing between the refund's read and write) to `refunds.test.ts`.
- **3:** write PR 8's list into `docs/areas/shop.md` (or payments.md): list the payment intent's refunds and match metadata `key`
  before a retry; on `refund.failed`, give the coins back to that purchase and alert; void a pending refund when its purchase is
  disputed. Nothing to build now beyond the seam's comment.
- **4:** the privacy page says a closed or banned account emails support to download or delete its data; add the "others see it as a
  deleted account" item to the decision note as deferred to PR 10, with PR 10's Download/Erase beside Reopen.
- **6:** `AND u.closed_at IS NULL` in `userFromToken`'s read, with a test.
- **7:** log the support refund with the admin's email and the order.
- **8:** `.purchase-refund-line { min-height: 4.2em }` (or the equivalent) so every row is the same height at 320 px; extend the e2e height
  check to the "past 14 days" line.
- **9:** Eric's words, Dec 2: "abuse quietly greys refunds (the hold)". So during the 90-day hold the Refund button is greyed with its
  reason line (shown, never hidden); support's email path still works.
Typecheck; the units you touch; `profile.spec.ts` refunds locally, phone and computer, under the e2e lock. Retake the two stills
(the refund message on phone, Purchases after a refund on computer) on `stills/payments-pr9`. Changed checks (old → new) in
`notes/pr-body.md` (start from `gh api repos/ericmueller21k-gif/chessroyale/pulls/1142 --jq .body`). Don't open PRs or wait on CI.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.
