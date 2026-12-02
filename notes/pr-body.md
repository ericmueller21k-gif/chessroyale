## Payments PR 7: the coin screen, the heads-up, the profile's line, Purchases (against a stand-in for Stripe)

**What changed**
- The shop's coin count is now a button (coin, count, "+") that opens **Coins**. Play to earn comes first ("about 140 an hour"), then the
  five packs, each with "or about N games of play". A Buy that can't be bought is greyed with the server's line (`GET /api/buy`, as it
  is), and a tap shows the line; while held, the tap posts `/api/buy/tap` (once a minute). Then Eric's notes, Refunds, and "Something
  wrong with a payment?", word for word.
- **Heads-up** (Eric, Dec 2), with Continue / Not now and "Don't show this again". It shows at each visit until the box is ticked;
  the flag is stored on the account (`users.buy_notice_off`, a nullable column, so a **stored-data change**).
- **The band question** at the first Buy (month and year; only the band is posted). After it, the **stand-in checkout**
  (`POST /api/buy/fake`, only where TEST_SWITCHES is on) goes through the real `recordCheckout` and `creditPurchase`. The app's
  `checkout()` is the one function PR 8 swaps for Stripe. Then the **first purchase's one-time pop-up**.
- **Profile:** your own shows "Total coins N · Refundable N"; a tap opens **Purchases**. Settings → ACCOUNT → Purchases and the coin
  screen open it too. Each paid purchase shows its order number (the ledger ref, in fours), date, price, coins and status.
- `GET /api/buy/purchases`, `POST /api/buy/heads-up`; `PAYMENTS.screen` (35 coins a game, 4 games an hour).

**Lane:** targeted, as briefed. It adds one users column and a test-only route that credits coins, so the director may want the full lane.

**Tests:** new `packages/server/test/coin-screen.test.ts`, `packages/app/test/coin-screen.test.ts`, and the e2e section
`e2e/profile.spec.ts` "buying coins" (passes on phone and desktop locally). `account-data.test.ts`'s pinned users columns gain
`buy_notice_off`. No test check was removed. None of them guards one of Eric's rules. e2e specs: those of "the shop, crates and icons"
(Coins.tsx and payments.ts were added to its paths). purchases.ts is in `full`, so the PR runs everything.

**Stills:** branch `stills/payments-pr7`: the heads-up, the coin screen (light and dark), the stand-in checkout and Purchases, on
phone and computer.

Decision: `docs/decisions/2026-12-02-coin-screen.md`. Area pages: `payments.md`, `shop.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWEKpCLEHCeewb26j
