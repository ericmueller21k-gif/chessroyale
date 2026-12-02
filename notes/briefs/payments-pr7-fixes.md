# Payments PR 7 (#1136): the review's fixes. Opus, xhigh (money). About 90 minutes

Read the review: `git fetch origin review/payments-pr7 && git show FETCH_HEAD:review.md` (re-read at 205c8397). Branch
`claude/payments-pr7` (the PR's; push there; main is already merged in). Do M1, M2, M3, m1, m2, m3 and n1, each with a test that fails
without it. The director's calls:
- **M1:** the order number a player sees is derived from the checkout's `session_id` (the first 12 bytes of its SHA-256, in groups of
  four), never the ledger `ref`. Support finds an order by that number. Write in the decision note that the `ref` is never shown, emailed
  or sent to Stripe.
- **M2:** the coin screen and the checkout window draw the server's packs (`status.packs`) once loaded; the bundle only for the greyed
  placeholders while loading; a pack missing from the server's answer is greyed; the checkout gets the server's pack.
- **m2 wording:** "You can refund coins you haven't spent from your profile within 14 days of buying them, no questions asked." The two
  no-questions item returns are for the account's whole life (Eric, Dec 2: "2 refunds per account"): say "2 items in all".
- **m1:** the profile's coin line and Settings → Purchases greyed for `limitedGuest()` (shown, never hidden; a tap opens the sign-up
  prompt), and the coin-screen test that lets a guest tick the heads-up says it holds only where sign-in isn't set up.
Typecheck; the server and app units you touch; the coin screen's e2e locally (phone and computer) under the e2e lock. Add the changed
checks (old → new) to `notes/pr-body.md` (start from the PR's body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1136 --jq .body`).
One still per platform of the coin screen and the profile's line, on `stills/payments-pr7`. Don't open PRs or wait on CI. Commits end
with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
