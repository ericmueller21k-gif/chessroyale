# Review: PR #1382, payments PR 8 (Stripe test mode), head 8c177706. Read-only, xhigh. Dec 13.

**Verdict:** the webhook, credit-once, who-buys and secrets all hold. Two fixes before live (S1 and S2, both cheap) and two minors. All three changed checks are justified.

## Should fix
**S1. A hand refund in Stripe's Dashboard that finishes one of our own refunds is booked as a new refund** (sure: high on the code; it needs a stuck or failed refund first).
`purchases.ts:1159` dashboardRefund never looks at our own refunds rows. And the PR's own alerts send support to the Dashboard:
`index.ts:191` ("still pending past 23 hours: send them by hand in Stripe") and `checkout.ts:281` (refund.failed: "refund it by hand").
Here is the scenario. A player refunds a pack they partly spent: `coins` row pending, purchase part_refunded, unspent coins already taken. The send fails, and the alert fires.
Support refunds that amount in the Dashboard. `charge.refunded` arrives with no metadata key, so dashboardRefund runs and
`takenBefore`/`take` (`:1172-1174`) take **more coins** (the spent ones; the wallet can go below zero). It also counts a **second hold strike** and doubles
`refunded_cents`. Our `coins` row stays `pending`, so stuckRefunds alerts every 15 minutes forever. A full refund (or a `claim` or `unclaimed` row)
takes no extra coins but leaves the same endless alert. If support does it within 23 h, retryRefunds' list-first check misses
the Dashboard refund (no key). If the first send never reached Stripe, the retry POST goes through: **money sent twice**.
Fix: list-first (`stripe.ts:237`) makes a retry safe at any age. So for the Stripe sender, drop the 23 h cut in retryRefunds and stop
telling support to use the Dashboard. For refund.failed, resend through the API under a new key. Or have dashboardRefund settle a pending or failed row of
ours on that purchase instead of taking coins again.

**S2. `PAYMENTS.live` on while the key is still sk_test_ sells to every player for free** (sure: high).
`checkout.ts:65` `PAYMENTS.live || (isTestKey(key) && admin)`. If the go-live PR flips `live` before Eric swaps the Worker secret, every player
can buy unlimited coins with 4242 4242 4242 4242, and the screen even prints the test card. Fix: `isTestKey(key) ? admin : PAYMENTS.live`.
A test key never sells to players. Add one who-buys check for that.

## Minor
**M1. A paid session whose amount or currency doesn't match is dropped silently** (`purchases.ts:613`). Nothing is credited, refunded or alerted. The row stays
`pending` without a payment_intent, so a later dispute or Dashboard refund for it is acked and lost. The sweep also re-reads it every 15 minutes
forever, oldest first with a limit of 20, so 20 of these would stall the sweep for everyone. Likelihood is low: the server sets both values, there are no promo codes, and Adaptive
Pricing keeps the session's amounts in USD for sessions made since Mar 2025. Record it `unclaimed` (refunded at once) or alert ops.
**M2. Test sales stay in the production tables like real ones**: credited coins, sales records kept 7 years, stats. After the key
goes live, refunding a `cs_test_` purchase calls the live API, gets a 404, and the stuck alert runs forever. A leftover pending `cs_test_` row 404s in every
sweep and in that admin's every Buy (closeCheckout throws, so the Buy answers 502). Before live, erase or mark them, or skip sessions whose
mode doesn't match the key. Put this on the go-live list.
Nit: the PR body says that without the webhook "refunds and expiries then wait for the sweep". Dashboard refunds and disputes are never swept.

## Checked, no finding
- **Webhook**: the signature is checked first on the raw body, against every v1, in constant time, within 300 s. A replay inside the window changes nothing: every handler is
  once by its own key. No Origin, cookie or Access is needed, and only that exact path is served. A missing secret or key answers 503. The other mode is ignored.
  A session, PI or dispute that isn't ours is ignored.
- **Credit once**: the webhook, the return check and the sweep all go through `pay:<ref>`. The unclaimed refund is guarded in one batch. Another account's
  session answers unknown. Coins come only from Stripe's read and our row. Nothing reaches the browser before recordCheckout. An idempotent retry gives the same session.
- **Who buys**: a non-admin is refused by buyStatus before Stripe is asked, a live key with live off sells to nobody, and `/api/buy/fake` is gone once a key is set.
- **Secrets**: StripeError strips key-shaped text, and nothing is logged, answered or committed. The diff has only example.com emails and fake keys.
- **Changed checks**: `checkoutMinutes` 30 → 31 (Stripe's 30-minute floor by its own clock): OK. Expired-but-paid → `unclaimed` and refunded:
  OK (the money must go back). ledger guard 7 → 9: OK (both new UPDATEs touch status and refunded_cents, never `remaining`).
