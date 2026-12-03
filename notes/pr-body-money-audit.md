## The money audit's fixes

**Lane: full** (coins, rewards, payments, stored data). **Label: `full-e2e`.** Branch `claude/money-audit-fixes`, from main at `97b98d4`.

The money review (`review.md` and `probes/probe-money.test.ts` on branch `review/fable-money`) found five gaping issues, four promises the
code didn't keep, and a missing daily count. This PR fixes all of them in the brief's order, one commit each. Every probe is now a real
test that passes; probe 4's expectation changed (below). Each call has its own note in `docs/decisions/2026-12-03-*.md`, and
`docs/areas/payments.md`, `shop.md`, `accounts.md` and `ops.md` follow.

1. **`PAYMENTS.live` is the server's switch** (`2026-12-03-sales-switch.md`). While it's off, core's `buyAnswer` refuses first with
   `BUY_LINES.notOnSale`, so no band is asked or stored and `recordCheckout` and the stand-in checkout refuse. Each server function
   defaults to the setting, so a caller that forgets it keeps sales closed. A test server opens sales with a new variable, `SALES_TEST`
   (the e2e's, in `playwright.config.ts`), not with `TEST_SWITCHES`, so one variable set by mistake on production can't hand out coins.
   Staging has no `SALES_TEST`, so its coin screen shows "not on sale", as production does.
2. **Solo pays only on a game the server replays** (`2026-12-03-solo-check.md`). A solo result and a solo boss battle's finish carry the
   game (`SoloMatch.soloLog`: your turns, and for a 50 v 50 or a boss battle every board it was played on). The server (chess's
   `checkSoloLog`, `SOLO_CHECK`) pays nothing unless every move replays legally, the mode is the one the start named
   (`solo_games.mode`), and its clock allows a second a turn. Your moves count only up to what the boards hold, and a win stands only
   where a board shows your mate or the move cap. If the check fails, the result says "No XP: we couldn't check this game.": no XP,
   coins, daily reward, levels or quests, and the result row's moves are 0 (no Welcome Crate). A boss token needs the replay to pass,
   then 10 of your moves or 5 minutes. **No server spot-check of the boss's moves:** the reason is in the note. The boss kit plays every
   boss's battle through the check (`packages/chess/test/solo-check.test.ts`), so a real game always passes.
3. **Refunds, chargebacks and the hold follow the person** (`2026-12-03-counts-follow-identity.md`). Delete account keeps them under the
   hashed email and Google id (new table `payment_counts`), and the next sign-in with either takes them back. Kept for 7 years. The
   privacy policy and the terms say so.
4. **No coin packs while the balance is below zero** (`2026-12-03-below-zero.md`). Buy is greyed with the reason, in the rule's order and
   in the checkout's statement. A purchase whose coins weren't spent but aren't in the wallet says `REFUND_LINES.lowBalance`, never
   "spent".
5. **A refund whose money failed never makes a chargeback count** (`2026-12-03-unsent-refunds.md`). A chargeback on a purchase with a
   pending refund is handled like one on a purchase refunded in full: no coins, no count, no hold, and the refund is marked `void`. The
   Worker's schedule retries pending refunds by the same key for 23 hours, inside Stripe's idempotency window (`retryRefunds`).
6. **What the pages promise, the code does** (`2026-12-03-promises-kept.md`). The Handbook's key price is the one the shop's card
   charges. The claw machine's 25% is listed in Crates and items. A deleted account's sales records are erased 7 years after each sale
   (`eraseOldSales`). The terms say the under-18 month starts at 8:00 UTC on the 1st.
7. **One log line a day of the coins made and taken away, by reason** (`2026-12-03-coins-day.md`; `coinsDay`, `"ops":"coins"`, with the
   daily ledger check).

**Where I disagreed with a probe:** probe 4 expected a pack bought while the balance is below zero to refund in full. Instead, no pack is
sold below zero: Buy is greyed with why. Its test (`refunds.test.ts`, "below zero after it…") checks that rule, and a second test checks
the refund line it found false. Probe 2 calls `recordCheckout` with the defaults, so it runs where `PAYMENTS.live` is off. The test files
that buy now mock `PAYMENTS.live` on, as they mock `SHOP_FREE` off.

### What players see

- **The coin screen while packs aren't on sale (production until PR 12):** every pack is greyed in its place with "Coin packs aren't on
  sale yet. You can earn coins by playing." The birth month question isn't asked.
- **Below zero after a chargeback:** Buy is greyed with "Your coin balance is below zero. The coins you earn pay that back, and then you
  can buy again." A Refund that used to say "You've spent the coins from this purchase." when they weren't spent now says "Your coin
  balance is too low to refund these coins. Email support@hunchess.com."
- **Solo:** nothing changes for a player on the current app. An app cached from before the deploy gets "No XP: we couldn't check this
  game." (and "No coins: …") for one result, until it reloads.
- **Handbook:** "A crate key costs 50 coins, about $0.50." (it said 100). New line: "Boingo's claw machine takes one boss token a play
  and wins that boss's crate 25% of the time."
- **Terms:** the month is "each month, which starts at 8:00 UTC on the 1st"; "Deleting your account and making a new one with the
  same email address or Google account doesn't start your refunds, chargebacks or a pause over."; earned coins pay a debt back "before
  you can spend or buy coins again". **Privacy:** sales records "for 7 years from each sale"; the counts kept hashed for 7 years after a
  delete.

### Checks changed (old → new)

None guards a rule in `docs/rules/eric.md`.

- `packages/core/test/payments.test.ts`: `refundOffer` with an empty or negative wallet: "spent" → `REFUND_LINES.lowBalance` (spent only
  when nothing is left unspent). The fixture gains `onSale` and `coins`. Adds: not on sale first, and below zero.
- `packages/app/test/coin-screen.test.ts`: the fixture gains `onSale` and `coins`. Adds: not on sale (every pack greyed) and below zero.
- `packages/app/test/handbook.test.ts`: the key's price `SHOP.prices.key` → `shopPrice(SHOP.prices.key)`; "each calendar month" → "each
  month, which starts at 8:00 UTC on the 1st"; "for 7 years, under" → "for 7 years from each sale, under". Adds: the claw line, the
  terms' delete line and the privacy policy's kept counts.
- `packages/core/test/xp.test.ts`: `XP_NONE_LINES` gains `unchecked`.
- `packages/server/test/ledger.test.ts` (the static guard): purchases.ts's writes to `purchases` 6 → 7 (`eraseOldSales`; a kept sale has
  nothing unspent and no `ref`). Adds: `coinsDay`.
- `packages/server/test/account-data.test.ts`: the pinned schema gains `payment_counts`.
- `packages/server/test/xp.test.ts`: `endSoloGame` answers the start's `mode` too.
- `packages/server/test/boss-tokens.test.ts`: "solo: timed by the server's clock alone" → "by the server's clock and its replay of the
  game": finishes carry a game, and 10 replayed moves count before 5 minutes. Adds: probe 1b (no game, an illegal move, no board, too
  fast).
- `accounts.test.ts`, `rewards.test.ts`, `solo-abandon.test.ts`, `welcome.test.ts`: solo starts name their mode and results carry a game
  (`test/solo-log.ts`). In `solo-abandon.test.ts`, each game starts in the mode it's marked with, and a mark keeps the start's mode. In
  `welcome.test.ts`, results with no game, a game in the wrong mode or too few moves don't count. Adds: probe 1 (`rewards.test.ts`).
- `who-buys`, `coin-screen`, `purchases`, `refunds`, `payments-admin`, `closed-accounts` (server): `PAYMENTS.live` mocked on. Adds: probe
  2 (`who-buys`, `coin-screen`), probes 3a and 3b, 4 and 5 (`refunds`), `retryRefunds`, and `eraseOldSales` (`purchases`).
- `e2e/welcome-crate.spec.ts`: `finishGame` names its mode at the start and posts a Classic game. `e2e/profile.spec.ts`, "buying coins":
  adds one check, every pack greyed with its line while packs aren't on sale.
- New: `packages/chess/test/solo-check.test.ts` (the check, and every boss's kit battle through it).

### Tested

- Typecheck. The unit suites of core, server and app, and `solo-check.test.ts`.
- e2e locally (phone): `xp.spec` (a won battle with a level-up, the God King turn, a played battle), `xp-rewards` (the daily reward),
  `quests` (a won game finishing quests), `welcome-crate`, `shop` (a counted solo battle's token), `profile` (buying coins with the new
  check, and refunds). Desktop: `fairplay` (the Payments tab) and `handbook`. All passed.

### Follow-ups (not in this PR)

- **Stripe (PR 8)**, and a daily check of Stripe's paid sessions, refunds and disputes against `purchases` and `refunds`. Also: list the
  payment intent's refunds before any retry past 24 hours, and alert ops on refunds pending over a day.
- **A coin sink:** keys and crates sold for coins. The shop is free (`SHOP_FREE`) and the terms' "Everything else costs coins" isn't
  true yet.
- **The order number in an indexed column** set at checkout (`findOrder` hashes every paid purchase).
- The rest of the review's section 3: the ledger backfill (the daily check still reports the same 4 accounts), and a refund of unspent
  paid coins when an account is closed.
- A made-up solo game that is legal chess still pays like a real one. The daily caps and fair play's boss results guard are the limits
  (the solo-check note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsLJJ15pLqaxJLDrGF
