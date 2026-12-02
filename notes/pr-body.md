## Two of Eric's Dec 2 calls: a closed account's email can't buy again, and no Canada or Quebec extras before launch

**Lane: full** (a new D1 table and the rule for who may buy; the legal pages are copy). Brief: `notes/briefs/chargeback-reuse-and-canada.md`.

### What changed
- **A closed account's email can't buy again** (Eric: "that sounds like a real issue ... just make it a simple solution"; #1154's review, nit 7). Every erase of a closed account (the 90-day schedule's and an admin's Erase) now keeps its email and Google id, hashed the way fair play hashes them (the email normalized), in a new table `closed_identities` (kind, hash, at). The table stores no account id and no address. A new account with either one is `barred` (core's `BuyFacts`): every Buy shows the hold's line ("Purchasing isn't available on this account.") with no reason, it isn't asked its age, and the checkout's statement refuses it too. It can still play, earn and spend. Rows are kept for `PAYMENTS.closed.barYears` (7) years, as long as the sales records, and then the schedule deletes them. Fair play's `fairplay_identities` wasn't reused because a row there with no case counts as a ban. `sha256`/`normalizeEmail`/`identityHashes` moved to `identity.ts` (accounts.ts re-exports them) so purchases.ts can use them without loading accounts.ts. The decision note is `docs/decisions/2026-12-02-closed-email-cant-buy.md`.
- **No Canada or Quebec extras** (Eric: "they can send a request after the game's live"). Contact is email only: the postal-address and phone blanks are gone, and it now says "HunChess is run by HunChess LLC." The admin note and payments.md's before-purchases list drop Quebec and the address and phone. PR 11's decision note gets a dated line. The terms keep "the United States or Canada". The DMCA agent's P.O. box and the privacy policy's postal address are unchanged. The decision note is `docs/decisions/2026-12-02-canada-later.md`.

### Player-visible
- Privacy policy, Purchases, "Kept": "We then keep a hash of its email address and Google account id for 7 years. A hash can't be turned back into the address, and we use it only to stop a new account made with either from buying coins after those chargebacks."
- Terms, the closed-account point: "For 7 years after that, a new account made with the same email address or Google account can play but can't buy coins." The brief asked only for the privacy line. I added this one for the same reason PR 11 stated the pause in public (decision note, call 6).
- Contact: no postal address or phone.
- A barred account's coin screen looks the same as a held account's.

### Stored data
- New table `closed_identities (kind TEXT, hash TEXT, at INTEGER, PRIMARY KEY (kind, hash))`, made with `PURCHASES_SCHEMA` (IF NOT EXISTS; no migration). It's covered by the `purchases` store in account-data.ts: erase writes the account's hashes only while `closed_at` is set, and the download adds `closedAccountBefore`. `eraseClosed` adds one `DELETE … WHERE at <= cutoff` per run.

### Checks changed (old → new)
- `account-data.test.ts` SCHEMA_COLUMNS: added `closed_identities: "kind hash at"`.
- `purchases.test.ts` "the download has every purchase…": the expected download gains `closedAccountBefore: false`.
- `handbook.test.ts` "Contact: … the postal address and phone still Eric's blanks" → "… email only, with no postal address or phone": `"HunChess LLC, [postal address], [phone]."` → `"HunChess is run by HunChess LLC."`, and no "postal address", "phone" or blank.
- `handbook.test.ts`: the privacy policy's Purchases and the terms each gain an assertion for the new lines (with `barYears` from settings).
- `core/test/payments.test.ts` "refuses in order": `barred` comes after closed and before the country. `coin-screen.test.ts`: its facts gain `barred: false`.
- Added in `closed-accounts.test.ts`: the schedule's erase keeps only the hash and when. The same address written another way (Gmail dots, a +tag, capitals) gets the hold's line, is never asked the band question, gets no checkout, and its download says so. Another email buys. The row is gone after `barYears`. An admin's Erase keeps the Google id too. An open account's Delete account keeps nothing.
- None removed.

### Tests run
`npm run typecheck`; `vitest` on `closed-accounts`, `account-data`, `payments-admin`, `purchases`, `schema-fast`, `fairplay`, `accounts` (server), `core/test/payments`, and `coin-screen` and `handbook` (app): all pass. `node e2e/ci-select.mjs unmapped origin/main`: the new file is mapped (`full`, next to purchases.ts).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTwgViWJ7KPm11aUD
