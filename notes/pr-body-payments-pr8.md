Title: Payments PR 8: Stripe in test mode (checkout, webhook, return check, refunds' money), admins only

**What changed.** `server/stripe.ts` (form-encoded `fetch`, no SDK; the webhook's signature: HMAC-SHA256, every v1, constant time,
300 s) and `server/checkout.ts`: `POST /api/buy/checkout` (Checkout Session `mode=payment`, the pack's price inline before tax, cards
only, Stripe Tax only when the account has it on, 31-minute expiry, Idempotency-Key a hash of account + request id, no
`client_reference_id`/email/metadata; other pending checkouts closed at Stripe first); `POST /api/stripe/webhook` (completed → session
read from Stripe and credited once, `pay:<ref>`; expired; `charge.refunded` → Dashboard refunds, once by Stripe's id; `charge.dispute.created`
→ chargeback; dispute closed won and failed refunds alert ops); `POST /api/buy/paid` (back at `/shop?paid=<id>`: credits from Stripe's
word if the webhook is late); refunds' money through Stripe (payment's refunds listed first: never twice); a card from outside US/CA, a
paid session we had expired, or one whose amount or currency isn't ours is recorded `unclaimed` and refunded at once (the whole payment);
the 15-minute sweep for lost events; stuck refunds alert ops. `PAUSE_PAYMENTS` stops new checkouts only. `recordCheckout`'s `paused` is required.
**Who can buy:** `PAYMENTS.live` stays off. A test key (sk_test_) sells to `ADMIN_EMAILS` only, even with `live` on (the review's S2); a
live key sells to nobody until `live` is on (docs/decisions/2026-12-13-stripe-test-mode.md). **The review's other fixes:** a refund made by hand in Stripe's Dashboard
that sends the money of one of our pending or failed refunds settles that refund (`dashboardRefund`; the retry's list-first takes it as
ours too): no second coin take, count or `refunded_cents`, the stuck alert stops, and the retry never sends twice (S1). A mismatched
paid session no longer sits pending for the sweep (M1). The go-live list settles the `cs_test_` sales first (M2).

**Player-visible:** nothing for players (packs stay "not on sale"). Admins with the test key: the coin pop-up's line "Test mode: no real
money."; a Checkout card ("Test mode: no real money. Pay with Stripe's test card, 4242 4242 4242 4242, with any future date and any
security code." / "You'll pay on Stripe's secure page, and then you'll come back here with your coins."); back from Stripe the pop-up says
"N coins added.", "You left the checkout, so no money was taken.", or the server's line (BUY_LINES.paid*, priceChanged, stripeDown).
Stills (every key size): branch `stills/payments-pr8`.

**What Eric does (Stripe, test mode):** Developers → Webhooks → Add endpoint `https://hunchess.com/api/stripe/webhook`, events
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `charge.refunded`,
`charge.dispute.created`, `charge.dispute.closed`, `refund.failed`. Copy its signing secret (whsec_…) into a Worker secret named
**`STRIPE_WEBHOOK_SECRET`** (`STRIPE_SECRET_KEY` is there already). OK a Cloudflare Access bypass for `/api/stripe/webhook` (his account).
Then, signed in as an admin: Shop → coins → a pack → Pay → card 4242 4242 4242 4242. Until the secret and bypass exist, the return trip
still credits and the sweep settles checkouts, but refunds made in Stripe's Dashboard and disputes are never swept: they need the webhook.

**Changed checks (old → new):** who-buys "one open checkout": `checkoutMinutes` 30 → 31; its month-cap test's "30 minutes on" → the
setting's minutes. purchases.test "pays nothing … one not pending": a paid session on an expired row recorded nothing → `unclaimed`
(refunded at once). stripe.test "a wrong currency or amount never credits": stays pending → recorded `unclaimed`, refunded whole at once
(no amount sent), the sweep doesn't read it again. ledger.test static guard: purchases.ts writes 7 → 9. 69 `recordCheckout` calls in 5
files pass `paused` (no assertion changed). New: `stripe.test.ts` (23, with S1's two), who-buys' S2 check, one e2e check.

**Tests:** typecheck; server unit tests after the fixes (152 files, 2,632 tests) green locally; e2e `profile.spec.ts` buying coins (stand-in) and
the new Stripe check, phone and desktop, green. **Lane:** full (money, security, a new index on `refunds`): `full-e2e` and a review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsSfH7WopCCGvJC72E
