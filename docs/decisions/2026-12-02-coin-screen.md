# The coin screen (payments PR 7), Dec 2, 2026

Eric, Dec 2: a heads-up on Buy coins with "Don't show this again"; the screen's notes (free to earn, cosmetic, don't overspend,
appreciated), refunds and the email path for payment problems. Built against a stand-in for Stripe.

Calls made here:
1. **The heads-up shows at every Buy coins until its box is ticked** (either button with the box ticked stores it: `users.buy_notice_off`).
   "Not now" leaves the coin screen.
2. **Entry:** the shop's coin count is a button (coin, count, "+") that opens the coin screen. Purchases opens from Settings → ACCOUNT,
   the profile's line and the coin screen, as one sheet.
3. **The checkout's stand-in** (`POST /api/buy/fake`, only where TEST_SWITCHES is on) runs the real rule and credit; `checkout()` in
   `packages/app/src/payments.ts` is the one function PR 8 replaces. Elsewhere its Pay button shows greyed.
4. **Order number** (changed by the review's M1, the director's call): the first 12 bytes of the checkout session's SHA-256, in capitals
   and fours ("3F9A-0C21-…"). Support finds a purchase by it (`findOrder` in purchases.ts), a deleted account's kept sale too, since the
   session stays on the kept row. **The ledger `ref` is never shown, emailed or sent to Stripe.** Deleting an account drops a kept sale's
   `ref` so that nothing naming the buyer leads to its ledger rows, and an order number in our inbox or on Stripe's receipt would undo
   that. Stripe already knows the session, so the number links nothing new. (The player's own data download still holds the `ref`, as it
   holds the ledger rows it keys.) Pending and expired checkouts aren't listed.
5. **"or about N games of play"** at 35 coins a game, "about 140 an hour" (`PAYMENTS.screen`). One line box above the packs is never
   empty: what a tap said, the account's line, the 16-17 money left, or "Tap a price to buy."
6. **The packs are the server's** (review M2): once `GET /api/buy` answers, the screen draws its packs, with its coins and prices, and
   the checkout shows the server's pack. The app's own packs are only the greyed placeholders while it loads. The rows keep the app's
   order, so nothing moves as the answer arrives: a pack the app knows that the answer left out keeps its place, greyed, and a tap says
   "That coin pack isn't sold." Any pack only the server sells (a newer deploy than the app) comes after them (the delta review's n1).
   So a cached app never shows a price the server won't charge, and the box never shrinks.
7. **Guests where sign-in is set up** (review m1): the profile's coin line and Settings → Purchases show greyed, and a tap opens the
   sign-up prompt, as Open locker beside the line does. The server refused them already.
8. **The profile's line** (review m3): both numbers come from one read of `/api/buy/purchases`; "…" while it loads or if it fails.
9. **Refunds' words** (review m2): "You can refund coins you haven't spent from your profile within 14 days of buying them, no questions
   asked. You can also return up to 2 items in all that you bought with coins, and get those coins back." The 2 item returns are for the
   account's whole life (Eric, Dec 2: "2 refunds per account").
10. **A kept sale keeps only its checkout's day too** (PR 7's delta review D1): deleting an account cuts a kept purchase's `created_at`
   to its day, as its `paid_at` already was. Support finds a kept row by its order number, and its exact `created_at` led to its credit's
   ledger legs (they follow within minutes), and from them to the account's whole history.
