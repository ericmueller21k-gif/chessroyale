# Review: payments PR 7 (#1136, head 137b5909; re-read at 205c8397, with #1130 merged in)

Read-only, full lane. **Verdict: merge after M1 to M3.** What's sound: the client sends only a pack id, and `recordCheckout` and
`creditPurchase` take the coins and price from `PAYMENTS` and the row. The stand-in answers 404 without `TEST_SWITCHES`, which only
staging (its own D1) and the e2e set. The heads-up's flag gates only the heads-up, so the notes, Refunds and the email path always show.
The new column is a nullable `INTEGER`; the download includes it (`SELECT *`) and it is deleted with the users row.

**Revert-probes** (server units: coin-screen, purchases, shop-buy, who-buys, account-data). Without the `TEST_SWITCHES` gate, the tests
fail ✓. Without `/api/buy/fake`'s origin check, they fail ✓. Without `user_id = ?` in `purchaseList`, **all 45 still pass** (M3).

**M1. The order number is the ledger reference, which undoes review M1.** When an account is deleted, its kept sale loses its `ref`,
so nothing that names the buyer leads to the surviving ledger rows (`eraseMoves`). This PR shows that `ref` to the player and asks them to
email it to support. *Failing case:* Ann emails "order 3F9A-…" from her address, then deletes her account. Our inbox now ties her to her
ledger rows (`pay:<ref>`). If PR 8 prints the order number on Stripe's receipt, Stripe holds the same link. The brief asked for the ref,
so the director decides. *Fix (cheap while no real orders exist):* derive the order number from `session_id` (the first 12 bytes of its
SHA-256, in fours), since that is already on the kept row. Record in the decision that the `ref` is never shown or sent anywhere.

**M2. The screen shows the app's bundled prices and ignores the server's.** The server's `BuyPack` carries `coins` and `cents`. Coins.tsx
maps over `PAYMENTS.packs`, and the stand-in shows "Pay $X" from `packOf()`. *Failing case:* a deploy changes a pack's price. A cached app
(the service worker) or a tab left open still shows the old coins and price, while the server records and credits the new ones. In PR 8,
Stripe's page would then charge a price we didn't show. Also, a pack missing from the server's answer is drawn un-greyed. *Fix:* render
`status.packs` once loaded, using the bundle only for the greyed placeholders while loading. Grey a missing pack. Hand the server's pack to
the checkout window.

**M3. No test keeps another account's orders out of Purchases** (the probe above). *Fix:* in `server/test/coin-screen.test.ts`, Bob buys a
pack too. Assert that Ann's list has only her two refs and Bob's has only his one.

**m1. Guests (re-checked at 205c8397).** The server refuses a guest correctly. Where sign-in is set up, a throwaway probe got 403
`{signUp: true}` on every new write, `heads-up` and `fake` included, as well as `band` and `tap`. It wrote no row and no flag, and a signed-in
account still buys. The reads answer the guest's own empty state: `/api/buy/purchases` gives `{0, 0, []}`, and `/api/buy` greys every pack.
Two gaps remain in the app. The profile's coin line and Settings → Purchases stay live for a guest, though Open locker beside the line is
greyed. *Fix:* give both `guest-locked` when `limitedGuest()`, with a tap opening the sign-up prompt. Also, `coin-screen.test.ts` asserts
that a guest can tick the heads-up. That is true only where sign-in isn't set up, so say so in the test or drop it.

**m2. Wording.** It matches Eric's Dec 2 answers: 2 item returns, the 14-day refund, and chargebacks by email with the order number. But
"refunded within 14 days from your profile" can be read as 14 days from the profile. It also points to a button PR 9 builds. Suggested:
"You can refund coins you haven't spent from your profile within 14 days of buying them, no questions asked." If the 2 returns are for
the account's whole life, say "2 items in all". Land PR 9 right behind this one.

**m3. The profile line mixes two reads.** The total comes from `profile.shop.coins`. Refundable comes from `/api/buy/purchases`, whose
`coins` (from the same read, review n4) the line drops. A stale profile can show "Total 100 · Refundable 200". A failed load shows
"Refundable 0". *Fix:* use `data.coins`, and keep "…" when the load fails.

**n1.** settings.ts points to `reports/coins.md`, but the file is `reports/coin-report.md`. PR 8 must also delete `FakeCheckout` and
`COIN_WORDS.fake*`: `checkout()` isn't the only stand-in piece.

Checked and fine: at 320 px every `BUY_LINES` line fits the line box above the packs in 2 lines (measured: 50 px each), so nothing
shifts. A greyed Buy that can still be tapped is Eric's call (Nov 18).
