# Review: #1159 (a closed account's email can't buy again; Contact email only), at 57ea8b27

Read-only, high. Typecheck passes. The touched tests pass (closed-accounts, account-data, purchases, core payments, handbook, coin-screen: 119/119).

**Must:** none.

**Should**
1. **The 90 days before the erase are open.** The bar is written only at the erase. While the account sits closed, its owner can sign up
   with `wesley+1@gmail.com` or `wes.ley@gmail.com` and buy. `users.email` is unique only as written, and `closed` checks only that
   account. That window comes right after the 2nd chargeback, when a retry is most likely. A simple fix: write the same rows in
   `chargeback`'s closing batch, delete them in `reopen`, and keep the erase's upsert so it refreshes `at`. If kept as is, add one line
   to the decision note saying the gap is accepted.
2. **No test pins the checkout statement's bar.** Replacing `AND NOT ${bar.sql}` with `AND (${bar.sql} OR 1)` leaves every test green,
   because the pre-check refuses first. I checked by hand that the statement alone refuses: with readBuyRow's `barred` forced false,
   `recordCheckout` returns `ok: false` and writes no purchase row. Add that as one assertion.

**Nits**
- Once an account is erased, nobody can lift its bar for 7 years except with SQL. For a closure found to be a mistake after day 90,
  a note in the admin page or payments.md would do.
- `eraseClosed`'s new DELETE runs before the per-account `failed` handling. If it throws, the whole run throws and `failed` isn't counted.

**Checked, fine**
- **Hash:** sha256 of `email:`+normalized address, and of `google:`+sub. The normalization is fair play's, moved unchanged. Google's email
  is kept only when `email_verified`. The rows hold kind, hash and at, with no account id (the test asserts the columns). The hash is
  unsalted, so anyone with the table could confirm a guessed address. Decision call 2 accepts that, and the privacy line is accurate.
- **Who writes:** only an erase while `closed_at` is set (revert-probed: with the guard dropped, an open account's Delete account
  writes rows and the test fails). A ban alone writes nothing. The `users` row is deleted last in the batch, so the guard sees it.
- **Every buy path:** GET /api/buy, the band question (`askBand` is false), recordCheckout's pre-check and its statement, and the fake
  checkout (which goes through recordCheckout). creditPurchase credits only a recorded pending checkout. Revert-probes of
  `buyAnswer`'s `barred` and readBuyRow's `barred` each fail the tests.
- **Innocent bars:** Gmail dots and +tags are the same mailbox. Stripping +tags elsewhere could only merge addresses on a provider
  without subaddressing, which is rare and acceptable.
- **7-year cleanup** (probe: removing it fails the test). The download's `closedAccountBefore` reports only the account's own hashes.
  The privacy and terms lines match the code.
- **Contact:** no blanks left. The remaining postal-address blanks are the privacy policy's controller line and the DMCA agent's.
  The PR keeps both on purpose, and the law asks for both. Nothing else promises a phone.
