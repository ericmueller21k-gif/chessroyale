# Review: Payments PR 9 (#1142), refunds, item returns, chargebacks, the email path

Independent, read-only. Opus, xhigh, full lane. Read `c8de4aea..0333fa71` against `notes/briefs/payments-answers.md`, the design, CLAUDE.md
and eric.md. Ran refunds, ledger, ban-sign-in and core payments (69 pass), plus a scratch race probe (an `Sql` whose first batch runs
another action first, so it lands between a refund's read and its write). CI's `unit` and e2e were still running at the time.

**Verdict:** the rules match Eric's answers in effect. No double refund, no refund above what was paid, no refunding another account's
purchase and no refunding spent coins, including under races. Fix 1 to 4 before PR 8 wires Stripe. 5 is visible on every refund, so fix it in this PR. 6 to 9 are small.

## Findings, ranked

1. **A dispute on a purchase already refunded counts as a chargeback, and the 2nd closes the account.** Failing case (probe): two
   packs refunded with the button, then `chargeback()` on each (the player also called the bank while "5 to 10 days" ran): chargebacks 2,
   `closed_at` set, `refund_count` 4. Stripe also takes the disputed money, so we pay twice. Fix: in `chargeback()`, a purchase with
   `status = 'refunded'` records its row and is marked disputed, but doesn't add to `chargebacks` or the hold. The director asks Eric
   whether showing Stripe the refund counts as "fighting". (A part refund's dispute should still count.)
2. **The refund's as-read guard is pinned by no test (revert-probe 1).** I removed `remaining = ?` and the wallet check from `refundCoins`'
   `when`, and all 17 refund tests still pass. Without it, a spend landing mid-refund throws on the CHECK constraint (a 500 instead of a
   retry). A return landing mid-refund gives back $1.15 for 120 coins and leaves 400 bought coins stuck in a `part_refunded` purchase. The
   code as written is right: the probe passes on the PR. Fix: add that probe (a spend and a return landing between the read and the
   write) to `refunds.test.ts`, about 25 lines. Revert-probe 2 (returns' in-statement count `< 2`) is caught by "two at once". The extra
   probe 3 (`closedSignIn`, both paths) is caught by ban-sign-in.
3. **When the money step fails, nothing ends it, and the "never twice" claim lasts only 24 hours.** `sendMoney` marks `sent` on the
   first ok, and nothing gives coins back. Stripe refunds can fail later (`refund.failed`, a closed card), Stripe refuses a refund on a
   disputed charge, and its idempotency keys expire after 24 h. Failing case: Stripe accepts $1.15, the `status = 'sent'` write fails,
   and the cron retries 25 h later with the same key, so Stripe pays it again. Fix, on PR 8's list in payments.md: before a retry, list
   the payment intent's refunds and match metadata `key` (`<session>:<kind>`, never the op id, which holds the `ref`); on `refund.failed`,
   give the coins back to that purchase or alert ops; void a pending refund when its purchase is disputed.
4. **A closed account loses its data rights.** It can't sign in, so the privacy page's "Settings → Download my data / Delete account"
   are out of reach, and no admin tool downloads or erases one account. Failing case: a player closed by chargebacks emails "send me my
   data" or "delete me", and support has no way to do it. Fix: the privacy page says a closed or banned account emails support for both,
   and PR 10's tab adds Download and Erase now beside Reopen. Also, the design's "others see it as a deleted account" is neither built
   nor listed as deferred. Add it to decision item 10.
5. **The refund dialogs' buttons draw each label twice (from the phone still; the director's ask).** The cause is CSS specificity.
   `.fd-sheet button { font-family: inherit }` (styles.css:12453, specificity 0,1,1) beats `.ff-button`'s "Press Start 2P" (styles.css:8019,
   0,1,0). Inside the Purchases sheet the label falls back to Archivo but keeps `.ff-button`'s hard `text-shadow: 2px 2px 0 #0b0b1a`,
   which is made for the pixel font. On a proportional font at 9 px that shadow reads as a second, offset copy. It's not a duplicate
   element or a font-load repaint: getComputedStyle shows Archivo on the button inside the sheet and Press Start 2P on the same markup
   outside it. Affected: only PR 9's three moments over Purchases (Refund?, the refund message, Return?). The coin screen's PR 7 dialogs
   and the chargeback notice aren't in a sheet, and no other sheet renders an FF button. The "▶" is the house cursor for the main action
   (38 FF buttons, PR 7's "▶ Continue" and "▶ Pay" included); it looks stray only in the fallback font. Fix (tested on the same markup:
   pixel font, the usual FF shadow): `.fd-sheet .ff-button { font-family: "Press Start 2P", ui-monospace, monospace; }`. Add one check to
   the refunds e2e: Submit's computed font-family starts with "Press Start 2P".
6. **`userFromToken` doesn't check `closed_at`.** A sign-in that passed `closedSignIn` just before the closing batch keeps the session it
   makes. Admin test-account and resident sessions skip the check too. Fix: add `AND u.closed_at IS NULL` to its one read. That costs no
   extra round trip and makes "no path" hold structurally.
7. **The support refund isn't logged with the admin** (design §5: "Each logged with the admin"). Fix: one log line with the admin's
   email and the order, as test-accounts does.
8. **eric.md row height at 320 px (nit).** Measured with the app's CSS and Archivo: every row is 161 px at 360, 390 and 1280 px. At
   320 px the greyed `REFUND_LINES.old` takes 3 lines and that row is 177 px. Fix: `.purchase-refund-line { min-height: 4.2em }`, or a
   shorter line. The e2e height check uses only "has been refunded".
9. **Wording to confirm (nit).** Eric, Dec 2: "abuse quietly greys refunds (the hold)". The PR keeps Refund live while held (decision
   item 5). If Eric meant the button, the change is one condition in `refundOffer`.

## Checked and holding

14 days (`<` on both sides, edge tested); earned first; unspent only, never more than the wallet holds; opened items stay; 2 returns for
life, coins back where they came from; the hold on the 3rd refund (claims and chargebacks count, returns don't); chargebacks can take the
balance below zero, never fought. The probe's races (a spend, a return or a chargeback landing mid-refund; two taps) all end right. A
claim after a part refund pays 216 + 294 = 510 of 511 cents (tax included). The seam sends the session, payment intent, cents and
`<session>:<kind>`, never the `ref`. Every refund, return and notice POST refuses guests and other origins. The claim route is
admin-only. One column added with a default; negative wallets erase cleanly (`b.n <> 0`). The words match Eric's and the approved
design. `ban-sign-in.test.ts` only gained a test (no guard changed).
