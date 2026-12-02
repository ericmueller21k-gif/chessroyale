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
4. **Order number** = the purchase's ledger reference in capitals, in fours. Pending and expired checkouts aren't listed.
5. **"or about N games of play"** at 35 coins a game, "about 140 an hour" (`PAYMENTS.screen`). One line box above the packs is never
   empty: what a tap said, the account's line, the 16-17 money left, or "Tap a price to buy."
