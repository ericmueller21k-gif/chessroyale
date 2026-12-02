## Payments PR 9: refunds, item returns, chargebacks and the email path

Full lane (money, stored data, sign-in): please add the `full-e2e` label and an independent review. Built against PR 7's stand-in checkout (#1136, not merged yet: this branch starts from it, and merges main once #1136 lands). Eric's answers (`notes/briefs/payments-answers.md`) are the source; the calls are in `docs/decisions/2026-12-02-refunds.md`.

### What players see

- **Purchases** (your profile's coin line, Settings → ACCOUNT, the coin screen): every purchase now has its **Refund** button all the time. While it applies it reads "Refund $4.99 (520 coins)" with "You can refund the coins you haven't spent until Dec 16, 7:06 AM." under it. Otherwise it's greyed "Refund" with the reason under it: past 14 days, spent, refunded, or charged back. Rows keep their height either way.
- A tap asks "Refund this purchase?" ("You'll get $4.99 back the way you paid, and 520 coins come off your balance."), then shows **the refund message**: "$4.99 is on its way back to you. Refunds can take 5 to 10 days to reach your account." and Eric's words, with a box for an optional comment. Submit stays greyed until there's text, Close skips it, and a sent comment gets "Thanks! We read every one."
- **Item returns** (under the purchases): "You can return 2 more items that you bought with coins, and get those coins back." It lists each coin shop item you bought with coins, with Return, and asks first. Nothing is listed while the shop is free.
- **A chargeback's message**, once, on home the next time the app opens (Eric's words). After a 2nd chargeback the account is closed: signing in by email or Google says "This account is closed. Questions: support@hunchess.com".
- **Delete account** first says how many coins you can still refund, with Open Purchases.

Stills (one per platform) are on `stills/payments-pr9`: the phone shows the refund message over Purchases, and the computer shows Purchases after a refund.

### The rules

- Unspent bought coins refund for 14 days, with no questions asked. Earned coins are spent first, so a refund gives back the purchase's unspent part, never more than the wallet holds. The money is the price × those coins ÷ the pack's coins (rounded down), plus the tax paid in the same proportion. Opened items stay.
- **Coins first, money second:** one ledger op (`refund:<ref>`) takes the coins and the purchase's unspent coins to 0, marks it refunded or part_refunded (`refunded_cents` before tax), writes the refunds row and counts toward the hold. Then the money goes through one server seam, `SendRefund`. PR 8 swaps `standInRefund` for Stripe's call. Its key is `<session>:<kind>` and never names the ledger. A purchase is refunded once, and another account's order number is refused.
- **Item returns:** 2 in all, for life, with no time limit. Only coin shop items bought with coins can be returned. The coins go back where they came from: a purchase that's still paid gets its share back, and the rest comes back as earned. A returned item can be bought again (the buy's op becomes `…:r<n>`). Returns move no money, so they don't count toward the hold.
- **The hold:** the 3rd refund or chargeback (support's refunds count too) starts the 90-day hold on buying, as PR 6 built it. Held accounts can still refund.
- **Chargebacks are never fought:** every coin of the purchase not refunded already comes back, even below zero, and earned coins pay it back first. The purchase is marked disputed and counted, once. The 2nd closes the account in the same batch: `closed_at`, every session ended, and sign-in refused by email (403) and by Google (`?signin=closed`). The device isn't banned.
- **The email path:** support refunds a purchase in full by the order number a player emails, at any age and without a review (`POST /api/admin/payments/refund`, admins only; PR 10's tab adds the button). It counts as one refund.
- Guests can't reach any of it: the routes refuse them, and where sign-in is set up the guest limits refuse them first.

### Checks

- New: `packages/server/test/refunds.test.ts` (31 with the ledger file: the 14 days' edge, earned first, the item returns' count (also two at once), the hold, a chargeback (once, below zero, the 2nd closes), a second refund of the same purchase refused, another account's purchase refused, the comment, the email path, the API's refusals); `ban-sign-in.test.ts`, "a closed account can't sign in" (email and Google, through the whole Worker); `packages/core/test/payments.test.ts`, "refunds"; `packages/app/test/coin-screen.test.ts`, Eric's words word for word; `e2e/profile.spec.ts`, "refunds (payments PR 9)", phone and computer (passed locally, with "buying coins").
- `npm run typecheck` passes.
- **Checks changed (old → new), none removed, none guards a rule in `docs/rules/eric.md`:**
  - `coin-screen.test.ts`, "a guest: no checkout, an empty list": `/api/buy/purchases` was `{coins, refundable, purchases}` → now also has `returns: {left: 2, items: []}`.
  - `ledger.test.ts`, the static guard: purchases.ts's allowed writes to `purchases` 3 → 6 (a refund's, a support refund's and a chargeback's status; their `remaining` moves only through ledger.ts `takeBackLegs`).
  - `account-data.test.ts`, the pinned columns: `users` + `chargeback_seen`.

### Not in this PR

- PR 8: Stripe's refund call in the seam, the retry in the cron, Dashboard refunds, the dispute webhook calling `chargeback()`, and expiring an open checkout when a hold starts or an account closes.
- PR 10: the Payments tab, Reopen, and a closed account's 90-day keep before its erase.
- The director's call: keeping the hold's count against the hashed identity across a deleted account.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtqcgrGDt2Kq2Rf2ox
