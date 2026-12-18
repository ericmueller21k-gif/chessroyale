# Stripe in test mode, for admins only (Dec 13, 2026; payments PR 8)

**Eric (Dec 13):** he wants to do test payments with Stripe (the sk_test_ key has been a Worker secret since Nov 25).

**The call:** `PAYMENTS.live` stays off. A **test** key sells to admins (`ADMIN_EMAILS`) only, and the coin pop-up says "Test mode: no
real money." A **live** key with `live` off sells to nobody. No key: only a test server's stand-in sells. One rule: `checkout.ts` `salesFor`.

**Why:** Eric tries the real flow on the private site while no player can buy, and a live key added early can't take money. Also
`checkoutMinutes` 30 → 31 (Stripe refuses less than 30 by its own clock); a dispute closed won and a failed refund alert ops for now.

**The review's fixes (same day):** a test key sells to admins only even with `live` on, so flipping it early can't sell free coins.
A refund made by hand in Stripe's Dashboard that sends one of our pending (or failed) refunds' money settles ours, once
(`dashboardRefund`, and the retry's list-first), so nothing is taken or counted twice and the alerts may keep sending support there.
The 23-hour cut stays: past it, refunds Stripe keeps refusing would hold the retry's 20 slots. A paid session whose amount or currency
isn't ours is recorded `unclaimed` and refunded whole (no amount sent), since we never credited it.
