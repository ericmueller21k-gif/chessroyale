# Payments PR 8: Stripe in TEST mode (checkout, webhook, return check, PAUSE_PAYMENTS, the card's country). Opus, xhigh. Full lane.

Eric, Dec 13: he wants to do test payments with Stripe. PR 8 waits only for test keys, and the test key exists (ERIC-SETUP.md: a
`STRIPE_SECRET_KEY` sk_test_ Worker secret since Nov 25). Read notes/briefs/rules-common.md first, then
`docs/decisions/2026-11-17-payments-design.md` (section 1 "Stripe", its Nov 26 "Superseded in part" box, section 13 row 8) and
`docs/areas/payments.md` whole (every `TODO(payments PR 8)` marks what this PR replaces: the server's `fakeCheckout`, the app's
`FakeCheckout`, `COIN_WORDS.fake*`, the app's `checkout()`; refunds' real call and Dashboard refunds and the retry from PR 9's seams).

Build exactly the design's PR 8: `packages/server/src/stripe.ts` (form-encoded fetch, no SDK; Checkout Session `mode=payment`, inline
price_data from `PAYMENTS.packs`, automatic_tax only if the account has it on, our own random ref as the match key per the Nov 26 box,
30 min expiry, Idempotency-Key; the webhook signature checked with WebCrypto HMAC-SHA256, every v1, constant time, 300 s tolerance),
the webhook route `POST /api/stripe/webhook` crediting once (`creditPurchase`, op `pay:<ref>`), the return check (`/?paid=<id>` asks the
server, which reads the session from Stripe if the webhook is late; coins never from the redirect's word), refunds' real Stripe call
behind PR 9's seam (and the Dashboard-refund and dispute webhooks the design lists), `PAUSE_PAYMENTS`, the card's country.
- **Sales stay closed for players:** `PAYMENTS.live` stays false. Test purchases must work for Eric only on the private site: open
  sales for admins (ADMIN_EMAILS) while `PAYMENTS.live` is off and the key is a test key (sk_test_); say so on the coin screen
  ("Test mode: no real money"). A live key with `live` off sells to nobody. Write the call in a decision note.
- **Secrets:** read `STRIPE_SECRET_KEY` and a new `STRIPE_WEBHOOK_SECRET` (whsec_) from the Worker's env; never print, log or commit a
  value. If the webhook secret is missing, the webhook answers 503 and the return check still credits (it reads the session).
- Missing either secret locally: unit-test against recorded Stripe-shaped payloads and a fake fetch; the e2e keeps its stand-in
  checkout behind TEST_SWITCHES (the design's tests stay meaningful).

Prove it: typecheck, the server and core unit tests (new `stripe.test.ts`: signature good/bad/old/replayed, credit once under two
webhooks and a return check racing, a wrong currency or amount never credits, refunds' call shape, the admin-only test gate), the
payments e2e specs on phone and desktop. Update `docs/areas/payments.md` and `shop.md`, remove the TODOs. Branch `claude/payments-pr8`
from origin/main; push at each real step. PR body (at most 40 lines: what changed, what Eric must do to try it, changed checks
old → new) to `notes/pr-body-payments-pr8.md` on claude/director-notes, then report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. In the body, list exactly what Eric does in Stripe's test-mode Dashboard (the
webhook endpoint URL and which events) and the secret name to add; the Cloudflare Access bypass for `/api/stripe/webhook` is his to
OK (his account). Commit messages end only with your Claude-Session line. American English.
