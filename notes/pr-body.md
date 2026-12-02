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
- **Profile:** your own shows "Total coins N · Refundable N", both from one read ("…" while it loads or if it fails); a tap opens
  **Purchases**. Settings → ACCOUNT → Purchases and the coin screen open it too. Each paid purchase shows its order number, date, price,
  coins and status. A guest where sign-in is set up sees the line and Settings → Purchases greyed, and a tap opens the sign-up prompt.
- **The order number** comes from the checkout's session (the first 12 bytes of its SHA-256, in fours). The ledger `ref` is never shown,
  emailed or sent to Stripe. Support finds a purchase by its number with `findOrder` (purchases.ts), a deleted account's kept sale too.
- **The packs are the server's:** once `GET /api/buy` answers, the screen draws its packs with its coins and prices, and the checkout
  shows the server's pack. The app's own packs are only the greyed placeholders while loading; a pack the answer left out stays greyed
  in its place ("That coin pack isn't sold.").
- `GET /api/buy/purchases`, `POST /api/buy/heads-up`; `PAYMENTS.screen` (35 coins a game, 4 games an hour).

**The review's fixes** (`review/payments-pr7`, re-read at 205c8397): M1 the order number from the session, never the `ref`; M2 the
server's packs and prices on the screen and in the checkout, a missing pack greyed; M3 a test that keeps another account's orders out of
Purchases; m1 the profile's coin line and Settings → Purchases greyed for a guest where sign-in is set up; m2 the Refunds words ("within
14 days of buying them", "2 items in all": Eric, Dec 2, "2 refunds per account"); m3 the profile's line from one read; n1 the report's
path in settings.ts, and the stand-in's pieces (`FakeCheckout`, `COIN_WORDS.fake*`, the server's `fakeCheckout`) marked
`TODO(payments PR 8)`. Revert-probed: without `user_id = ?` in `purchaseList` the server test fails (M3), and with the `ref` as the order
number it fails twice (M1).

**Lane:** targeted, as briefed. It adds one users column and a test-only route that credits coins, so the director may want the full lane.

**Tests:** new `packages/server/test/coin-screen.test.ts`, `packages/app/test/coin-screen.test.ts`, and the e2e section
`e2e/profile.spec.ts` "buying coins" (passes on phone and desktop locally). `account-data.test.ts`'s pinned users columns gain
`buy_notice_off`. e2e specs: those of "the shop, crates and icons" (Coins.tsx and payments.ts were added to its paths). purchases.ts is
in `full`, so the PR runs everything.

**Checks changed by the review's fixes (old → new).** None of them guards one of Eric's rules (`docs/rules/eric.md`).
- `packages/server/test/coin-screen.test.ts`, the Purchases list: "the order number is the purchase's ledger reference" → each order
  number is its session's (`orderNumber(session_id)`, six groups of four) and the list's JSON holds no `ref` (M1). Added: Bob buys too,
  and Ann's list holds only her two orders and Bob's only his one (M3).
- The same file, the heads-up: "a guest's too" → "a guest's too, only where sign-in isn't set up"; added: where it is set up, a guest's
  tick is refused (403, `signUp`) and nothing is stored (m1).
- The same file, new: "support finds a purchase by its order number, typed any way, and after the account is deleted" (`findOrder`; the
  `ref` typed as an order number finds nothing).
- `packages/app/test/coin-screen.test.ts`: a buyable pack's tap `{kind: "checkout"}` → `{kind: "checkout", pack}` (the server's pack);
  `profileLine(12345, 520)` and `profileLine(0, null)` ("Refundable …") → `profileLine({coins, refundable})` and `profileLine(null)`
  ("Total coins … · Refundable …", m3); Refunds `toContain("within 14 days")` → the whole new text, word for word (m2); the
  `orderNumber("3f9a…")` check removed (the app no longer makes the number: the server test checks it). Added: `packRows`, the server's
  packs and prices, a missing pack greyed, the app's only while loading (M2).
- `e2e/profile.spec.ts`, "buying coins": added the server's packs (a changed price on the pack and in the checkout, a dropped pack
  greyed in its place, the packs' box the same height) and, with Purchases' read failing, the profile line's "Total coins … ·
  Refundable …".
- `e2e/landing.spec.ts`, "a guest where sign-in is set up (Dec 2)": added the profile's coin line and Settings → Purchases, each greyed
  and opening the sign-up prompt, with no Purchases sheet (m1).

**Stills:** branch `stills/payments-pr7`: the heads-up, the coin screen (light and dark), the stand-in checkout and Purchases, on
phone and computer; after the review's fixes, the coin screen and the profile's coin line, one each per platform (`fixes-*.png`).

Decision: `docs/decisions/2026-12-02-coin-screen.md` (call 4 rewritten for the order number; calls 6 to 9 added). Area pages:
`payments.md`, `shop.md`.

---
_Generated by [Claude Code](https://claude.ai/code)_
