# Payments PR 11: the public pages in the Handbook

**Lane: targeted** (Handbook text and routes, the terms and privacy wording; no money, storage or protocol code). Decision:
`docs/decisions/2026-12-02-payments-public-pages.md`.

## What changed
- **Coins and prices** and **Refunds** are new Handbook sections (`handbook/content.ts`). They read every number from `PAYMENTS` and
  `SHOP.prices.key`, and Prices says "Coin packs aren't on sale yet" while `PAYMENTS.live` is off.
- The terms gain **Buying coins** (`#hb-buying`). It covers who may buy, the $50 month for players 16 to 17, one checkout at a time, pausing
  buying without a reason, chargebacks never contested (the 1st gets a message, the 2nd closes the account, and a chargeback a buyer had a
  legal right to make doesn't count), and a closed account (no sign-in, kept 90 days, then deleted).
- The terms' "never bought with real money" line now points to Buying coins.
- The privacy policy gains a **Purchases** item (what's kept, why, how long, sales records kept 7 years after deleting) and adds Stripe to
  the services that handle data.
- **Contact** is a new legal section, with blanks for the postal address and phone.
- The Crates section's "nothing is sold for real money" now says "only coins can be bought with real money".
- `/refunds`, `/prices` and `/contact` open the Handbook at their sections (`handbook/route.ts`, `PAGE_PATHS`).
- Settings: adds `PAYMENTS.live` (false), and adds `PAYMENTS.closed.keepDays` (90) **word for word as PR 10 adds it**. Merging the second of
  the two PRs gives one obvious conflict in `settings.ts`: keep PR 10's block (`closed` and `admin`).
- `docs/drafts/payments/` is deleted. Its content now lives in the Handbook, checked against main.

## What players see
Three new Handbook sections (Coins and prices, Refunds, Contact), a Buying coins part in the terms, a Purchases item in the privacy policy,
and the new date December 2, 2026. Stills are on `stills/payments-pr11` (the refund policy on a phone and a computer).

## For Eric
- **Quebec:** coin packs shouldn't be sold there until the purchase pages and coin screen are in French (Charter of the French Language,
  s. 55). This narrows "US + Canada", so it needs your OK. The terms still say "the United States or Canada", which is what the code does.
- The postal address and phone are still blanks in Contact. Canada's provinces ask a seller online to give both.

## Checks changed (old → new)
- `handbook.test.ts`, the contents' order: chess-first … xp, privacy, terms → chess-first … xp, **prices, refunds**, privacy, terms,
  **contact**.
- `handbook.test.ts`, the addresses: /handbook, /faq, /privacy, /terms, /copyright → those plus **/refunds, /prices, /contact**. Each
  `PAGE_PATHS` entry now opens its section (this replaces the three single checks).
- `handbook.test.ts` gains five checks under "buying coins":
  - the prices table against `PAYMENTS.packs`;
  - "not on sale yet" shows only while `live` is off;
  - the refund policy's numbers, including with changed settings;
  - the terms and privacy wording, re-rendered with `PAYMENTS` changed;
  - Contact.
- `e2e/handbook.spec.ts`:
  - the contents' last two (Privacy, Terms) → last three (Privacy, Terms, **Contact**);
  - the address test gains /refunds, /prices and /contact (each lands on its section), the prices table, Contact's line, and the terms'
    "refund policy" link jumping to Refunds.
- None removed. Run locally: typecheck; vitest `packages/app` plus core's payments tests (227 files, 3,327 tests passed);
  `e2e/handbook.spec.ts` (7 passed).

## Before purchases open (on payments.md's list)
- The closed account's erase after 90 days (PR 10 leaves it open).
- Stripe's email receipts turned on (PR 8).
- Eric's answer on Quebec.
- The postal address and phone.
- Cloudflare Access bypasses for /refunds, /prices and /contact.
