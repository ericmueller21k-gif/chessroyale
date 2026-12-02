## Payments PR 9: refunds, item returns, chargebacks and the email path

Full lane (money, stored data, sign-in). **Until #1136 merges, this PR also shows PR 7's commits; PR 9's own changes start after `c8de4aea` on the branch.** Built against PR 7's stand-in checkout (#1136, not merged yet: this branch starts from it, and merges main once #1136 lands). Eric's answers (`notes/briefs/payments-answers.md`) are the source; the calls are in `docs/decisions/2026-12-02-refunds.md`.

### What players see

- **Purchases** (your profile's coin line, Settings → ACCOUNT, the coin screen): every purchase now has its **Refund** button all the time. While it applies it reads "Refund $4.99 (520 coins)" with "You can refund the coins you haven't spent until Dec 16, 7:06 AM." under it. Otherwise it's greyed "Refund" with the reason under it: past 14 days, spent, refunded, charged back, or held. Every row is the same height, at 320 px too (the reason keeps three lines' room).
- A tap asks "Refund this purchase?" ("You'll get $4.99 back the way you paid, and 520 coins come off your balance."), then shows **the refund message**: "$4.99 is on its way back to you. Refunds can take 5 to 10 days to reach your account." and Eric's words, with a box for an optional comment. Submit stays greyed until there's text, Close skips it, and a sent comment gets "Thanks! We read every one."
- **The refund's moments look like the rest of the app** (Eric, Dec 2: "keep our normal color scheme ... we don't want the blue there"): Refund?, the refund message, Return? and the chargeback notice are the app's own white (or dark) card, the sign-up prompt's, with its gold and grey buttons. No FF blue box, no "▶" and no pixel font, so the doubled labels are gone too. The coin screen's own moments (PR 7) keep their FF window.
- **While an account is held**, its Refund buttons are greyed with "Refunds aren't available on this account. Email support@hunchess.com with the order number." (Eric, Dec 2: "abuse quietly greys refunds (the hold)"). Support's email path still refunds. The profile's and Purchases' "Refundable" then reads 0, and Delete account doesn't offer a refund, so nothing points to a greyed button.
- **Item returns** (under the purchases): "You can return 2 more items that you bought with coins, and get those coins back." It lists each coin shop item you bought with coins, with Return, and asks first. Nothing is listed while the shop is free.
- **A chargeback's message**, once, on home the next time the app opens (Eric's words). After a 2nd chargeback the account is closed: signing in by email or Google says "This account is closed. Questions: support@hunchess.com".
- **Delete account** first says how many coins you can still refund, with Open Purchases.

Stills (one per platform, retaken after the review's fixes) are on `stills/payments-pr9`: the phone shows the refund message over Purchases in the app's own card, and the computer shows Purchases after a refund.

### The rules

- Unspent bought coins refund for 14 days, with no questions asked. Earned coins are spent first, so a refund gives back the purchase's unspent part, never more than the wallet holds. The money is the price × those coins ÷ the pack's coins (rounded down), plus the tax paid in the same proportion. Opened items stay.
- **Coins first, money second:** one ledger op (`refund:<ref>`) takes the coins and the purchase's unspent coins to 0, marks it refunded or part_refunded (`refunded_cents` before tax), writes the refunds row and counts toward the hold. Then the money goes through one server seam, `SendRefund`. PR 8 swaps `standInRefund` for Stripe's call. Its key is `<session>:<kind>` and never names the ledger. A purchase is refunded once, and another account's order number is refused.
- **Item returns:** 2 in all, for life, with no time limit. Only coin shop items bought with coins can be returned. The coins go back where they came from: a purchase that's still paid gets its share back, and the rest comes back as earned. A returned item can be bought again (the buy's op becomes `…:r<n>`). Returns move no money, so they don't count toward the hold.
- **The hold:** the 3rd refund or chargeback (support's refunds count too) starts the 90-day hold on buying, as PR 6 built it. While held, the player's Refund is greyed and refused, its write guarded on the hold too, so a hold that starts mid-refund greys it as well, and the refundable total is 0. Support's email path still refunds, and counts.
- **Chargebacks are never fought:** every coin of the purchase not refunded already comes back, even below zero, and earned coins pay it back first. The purchase is marked disputed and counted, once. The 2nd closes the account in the same batch: `closed_at`, every session ended, and sign-in refused by email (403) and by Google (`?signin=closed`). The device isn't banned. A closed account's session counts for nothing anywhere (`userFromToken` and presence's `cachedUserId` read only an open account's), so a sign-in that slipped in just before the closing batch never gets past it. **A dispute on a purchase refunded in full already** is recorded (its row, the price, `lost`) and the purchase marked disputed, but it isn't a chargeback: no count, no hold, no message, never closing. We accept that loss. A part refund's dispute still counts.
- **The email path:** support refunds a purchase in full by the order number a player emails, at any age and without a review (`POST /api/admin/payments/refund`, admins only; PR 10's tab adds the button). It counts as one refund, and each one is logged with the admin's email and the order.
- **The privacy page** now says a closed or banned account emails support to get a copy of its data or delete it (it can't sign in to Settings).
- Guests can't reach any of it: the routes refuse them, and where sign-in is set up the guest limits refuse them first.

### Checks

- New: `packages/server/test/refunds.test.ts` (21: the 14 days' edge, earned first, the item returns' count (also two at once), the hold, a chargeback (once, below zero, the 2nd closes), a second refund of the same purchase refused, another account's purchase refused, the comment, the email path, the API's refusals; from the review: a spend and an item return landing between a refund's read and its write, a dispute on a purchase refunded in full, a hold starting mid-refund, support's route and its log line); `ban-sign-in.test.ts`, "a closed account can't sign in" (email and Google, through the whole Worker); `packages/core/test/payments.test.ts`, "refunds"; `packages/app/test/coin-screen.test.ts`, Eric's words word for word; `e2e/profile.spec.ts`, "refunds (payments PR 9)", phone and computer (passed locally, twice each).
- Each review fix's test fails without it (revert-probed): 1 (the refunded dispute), 2 (the refund's as-read guard), 6 (`closed_at` in `userFromToken`), 7 (the log line), 8 (the row height at 320 px: 163.6 vs 180.4 px), 9 (the hold in `refundOffer`, and in the refund's write). The delta review's two as well: the refundable total while held (the hold test), and `closed_at` in presence's `cachedUserId` (its new test).
- `npm run typecheck` passes; the server's units pass (119 files).
- **Checks changed (old → new), none removed, none guards a rule in `docs/rules/eric.md`:**
  - `coin-screen.test.ts`, "a guest: no checkout, an empty list": `/api/buy/purchases` was `{coins, refundable, purchases}` → now also has `returns: {left: 2, items: []}`.
  - `ledger.test.ts`, the static guard: purchases.ts's allowed writes to `purchases` 3 → 6 (a refund's, a support refund's and a chargeback's status; their `remaining` moves only through ledger.ts `takeBackLegs`).
  - `account-data.test.ts`, the pinned columns: `users` + `chargeback_seen`.
  - `refunds.test.ts`, "the 3rd refund starts the 90-day hold": "refunds still work while held" (a held account's refund applied) → Refund greyed with `REFUND_LINES.held` and refused while held, nothing changes; support's email path still refunds and counts; Refund is back once the hold ends (Eric, Dec 2: "abuse quietly greys refunds").
  - `e2e/profile.spec.ts`, "refunds (payments PR 9)": the row-height check was one row before and after its refund, at the project's width → every row (refundable, past 14 days, refunded, held) one height at the project's width and at 320 px. The comment box's "nothing moves" check is the same exact equality, now measured once the card's slide-in has ended (it read 441.96876 vs 441.96875 mid-slide). Added: each moment is the app's card (`fd-sheet`, no FF window or "▶"), every button in Archivo with no text shadow (finding 5), and the held line.
  - `refunds.test.ts`, "the 2nd closes the account": added a session made after the closing batch, which `userFromToken` refuses (finding 6).
  - Delta review 1: `refunds.test.ts`, "the 3rd refund starts the 90-day hold": added `refundable: 0` while held (200 bought coins unspent) and `refundable: 200` once the hold ends; `e2e/profile.spec.ts`, the held step: added "Refundable 0" on Purchases' line.
  - Delta review 2: `capacity.test.ts`, "presence": added "a closed account's session counts for nothing here either" (`cachedUserId` answers null, as `userFromToken` does).

### Not in this PR

- PR 8: Stripe's refund call in the seam, the retry in the cron, Dashboard refunds, the dispute webhook calling `chargeback()`, and expiring an open checkout when a hold starts or an account closes. From the review (finding 3, listed in `docs/areas/payments.md`): before any retry, list the payment intent's refunds and match metadata `key` (Stripe's idempotency keys last 24 hours); on `refund.failed`, give the coins back to that purchase and alert; void a pending refund when its purchase is disputed; record Stripe's own disputed amount.
- PR 10: the Payments tab, Reopen, and a closed account's 90-day keep before its erase; Download and Erase beside Reopen for a closed or banned account; others seeing a closed account as a deleted one (the design's words, not built).
- The director's call: keeping the hold's count against the hashed identity across a deleted account.

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR

---
_Generated by [Claude Code](https://claude.ai/code)_
