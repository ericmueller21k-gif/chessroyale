# Delta review: Payments PR 9 (#1142), the review's fixes (`0333fa71..e21a1bba`)

Independent and read-only, Opus at xhigh, full lane. I ran refunds, ban-sign-in, ledger, account-data and core payments (93 pass) and
revert-probed each fix. CI was still running when I read it.

**Verdict:** all nine findings are fixed, and each has a test that fails without it. Probe 1 (the refunded-dispute branch removed), probe 2
(`remaining = ?` and the wallet check removed from the refund's `when`) and probe 6 (`closed_at IS NULL` removed) each fail exactly their
test. Removing the hold from `refundOffer` fails 3 tests, and removing it from the refund's write fails "a hold starting mid-refund". The
one new issue below is small and can be fixed in this PR.

## Findings

1. **"Refundable N" ignores the hold (new with fix 9).** `purchaseList`'s `refundable` doesn't look at `hold_until`. It feeds the profile's
   coin line, Purchases' line and Delete account's "You can still refund N coins you bought. Refund them before you delete your account".
   Failing case (probe): 4 packs of 200, 3 refunded, then the list returns `refundable: 200` while the 4th row says `REFUND_LINES.held`.
   The player is told to refund coins with a button that's greyed. Fix: answer 0 while `hold_until > now` (the rows already carry it from
   the same read), and add one assert to the hold test and to the e2e's held step.
2. **Nit: a closed account's session still passes `presence.ts` `cachedUserId`.** That read skips `closed_at`, so `accounts.md`'s "counts
   for nothing anywhere" is too broad. A session made after the closing batch can still read the town chat (`signedInReader`), see friends
   online and the tower party line, count as online and tag a bug report. None of these moves coins or acts as the account (every write
   goes through `userFromToken`). Fix: add the same `JOIN users … closed_at IS NULL` to its one read, or narrow the doc line.

## Checked and holding

A dispute on a purchase refunded in full writes one `lost` row (`chargeback:<ref>`, `ON CONFLICT DO NOTHING`) and marks it disputed. It
never touches `chargebacks`, `refund_count`, `hold_until`, the notice or `closed_at`, and a repeat answers `before`. A refund landing
mid-dispute retries into that branch, and a part refund still counts. While held, `refundOffer` greys Refund with its line, and the write
refuses it because `NOT EXISTS … hold_until > ?` is in the op's `when`. The retry then answers `held`, and `claimRefund` still refunds and
counts. Every `accountOf`/`userFromToken` route refuses a closed account's session. The four moments use `fd-sheet` and `fd-btn`, built
only from theme tokens. I rendered the card with the app's CSS in light and dark and it matches the sign-up card, with Archivo and no shadow.
The e2e checks that the card's box doesn't move through the comment and the thanks, and that every row is one height at 320 px. There's no
schema change. The new rows download and erase like the others, and `ledgerMismatches` is empty. The log line goes only to Worker logs,
and nothing is logged on a refusal.
