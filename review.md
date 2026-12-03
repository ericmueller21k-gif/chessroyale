# Review: Crate keys for earned coins (#1218, branch `claude/keys-for-coins` at 4cc11023)

Independent review, full lane (coins, a shop purchase). Read-only on the PR's branch. Brief: `notes/briefs/review-keys-for-coins.md`.

**Verdict: one Must (the app's side of a lost answer), then mergeable.** The server's buy is sound: it charges exactly once per
request id, never goes below zero, refuses guests, banned accounts and a paused shop, and its ledger entry reconciles. The first
daily key is once per account and nothing about it can be piled up. With `SHOP.discount` 0 and `SHOP.limited` [], no ribbon, struck
price, clock or "limited-time" line is left on any screen. The gap is in the pop-up: after an answer that never arrives, the next Buy
tap is a second purchase.

The probes are in `probes/` on this branch. To run them on a checkout of 4cc11023, copy `zz-probe-keys.test.ts` into
`packages/server/test/` and `zz-probe-key-retry.test.ts` into `packages/app/test/`, then run `npx vitest run <file>`. Run the
layout probe with `NODE_PATH=$(npm root -g) node probes/pop-size.cjs packages/app/src/styles.css`. All of them pass on 4cc11023, and
each one shows what this review claims.

## Must

### M1. A key buy whose answer is lost: Buy shows the browser's own error, and the next tap buys a second key

`packages/app/src/account.ts:768-770` (`buyCrateKey` → `postOnce`, a new request id on every call) and
`packages/app/src/screens/Shop.tsx:352-362` (KeyPop's `refused` step).

`postOnce` sends one id and tries it twice. If both answers are lost (the buy went through, but the phone never heard back, as in a
tunnel), it throws the browser's own `TypeError`. KeyPop then:
- shows that raw text as the pop-up's line: "Load failed" (Safari), "Failed to fetch" (Chrome);
- leaves Buy enabled (`short` is false for any non-402 refusal);
- reads nothing again, so the coin count still shows the coins from before the buy.

The player's next Buy tap calls `buyCrateKey()` again with a **new** request id. The server takes it as a second buy: 100 more
coins and a second key. The player meant it as a retry and can't see that the first buy went through. Keys aren't item returns
(P5), and once packs sell, those coins may be bought ones.

Probe: `probes/zz-probe-key-retry.test.ts`. A stubbed server buys once per id and loses its first two answers. After the first
call the app throws "Load failed", has made no `/api/me` read, and still shows 300 coins while the server holds 200. The second call
buys a second key under a new id (coins 300 → 100).

Fix (about 10 lines, the claw's pattern: `playClawOnServer(boss, request)`, `account.ts:746`, takes the caller's id):
- KeyPop makes one request id when it opens, keeps it after any answer it didn't get (no status, or 500 and up), and makes a new
  one only after a definite answer (200 or a 4xx).
- `buyCrateKey(request)` passes that id. A tap after a lost answer is then a true retry: the server answers the first buy.
- On a lost answer, call `refreshProfile()`, as the 402 path does, and show a plain line in place of the browser's text, for
  example "We couldn't reach the server. Tap Buy to try again." Retrying is safe because the id is the same.
- A test of this in the app's unit tests, beside `locker-pick.test.ts`'s stubbed server.

## Should

### S1. The decision note says "earned coins only"; the code spends bought coins too

`docs/decisions/2026-12-03-keys-for-coins.md:1,3` against `packages/server/src/accounts.ts:1712-1728` (`applySpend`).

The note's title says "Crate keys sell for earned coins", and it quotes the economy review's "earned coins only". `buyKey` takes
earned coins first and then the oldest purchase's coins. Probe P3: with 30 earned and a 200-coin pack, a key leaves 130 coins, all
of them bought. The internal handbook says the same ("earned coins first, then bought ones").

The code follows Eric's approved payments design ("key 100 coins", "A key bought and used is spent coins": section 8 and the
refunds part of `2026-11-17-payments-design.md`). Today no bought coins exist (`PAYMENTS.live` is off), so nothing is wrong yet. The
problem is the record. When PR 12 turns packs on, keys become buyable with money-bought coins, which makes them paid crate openings.
The review flagged that kind of product as the one regulators watch most, and the decision note would still say the opposite.

Fix: one line in the note, for example "Bought coins pay for keys too once packs sell (the payments design: earned first, then
bought); the review's 'earned coins only' holds only while `PAYMENTS.live` is off." If the director wants earned coins only, the
guard is instead to refuse a plan with `draws.length > 0` in `buyKey`, with its own short line.

### S2. The Refunds page says coin buys can be returned; a key can't

`packages/app/src/handbook/content.ts:485`: "Over the life of your account, you can return up to 2 items you bought with coins in
the shop, and get those coins back."

Since this PR, a crate key is the only thing the Shop sells for coins (catalog items are free while `SHOP_FREE` is on). But
`itemReturns` (`purchases.ts:1174`) lists only `reason = 'shop'` buys, so a key never appears under Item returns. Probe P5: after a
key buy, `itemReturns` answers `{ left: 2, items: [] }`. On a policy page, a player could read the line as covering their key.

Fix: add the sentence "Crate keys can't be returned." to that item (its own sentence, per `writing.md`), and pin it in
`handbook.test.ts` beside the PR's other Handbook checks.

### S3. The two refusals in the PR body have no test of their own

The PR body says "`PAUSE_SHOP` refuses it" and the brief asks for "never for a guest". Both work: probe P1 gives 503 with
`pausedLine("shop")` and a guest's 403 with `GUEST_LINES.shop`. But no test names `/api/shop/key`:
- The pause is a hand-written path list (`api.ts:803`). `kill-switches.test.ts:146` checks only `/api/shop/buy` and
  `/api/locker/open`.
- The guest refusal comes from the `/api/shop/` prefix. `guest-limits.test.ts:243-254`'s `locked` list doesn't include the key.

Fix: add `["/api/shop/key", GUEST_LINES.shop]` to `locked`, and one `post("/api/shop/key", { request: "tap-00000001" })` line beside
`kill-switches.test.ts:146`. These are two lines in existing tests for a kill switch on a money route.

## Nits

- **N1.** `firstDailyKeyOp`'s guard counts the account's daily `series_crate` rows (`rewards.ts:76`). Counting its `daily:` ops
  (leg 0, any kind) would still hold if `XP.dailyCrates` is ever 0 for a while: dailies paid then have no crate leg, so an old
  account's next daily with a crate would look like its first and get a key. This only happens through a settings change.
- **N2.** `Crates.tsx:772` capitalizes `everyLevel(...)` with `.replace(/^e/, "E")`, and the sentence goes from "gives you one" to
  "sells them". "Every other level gives you one, and the Shop sells them for 100 coins." reads fine today. A sentence-start helper
  would be sturdier than the regex.
- **N3.** `docs/areas/shop.md:49` ("The day's coins") lists what `spent` holds (the coin shop, take-backs, erases). The day's log
  now also has `key`.

## What I checked and found sound (with its probe)

- **One charge per request id** (`accounts.ts:1712-1728`). The `firstLeg` check runs before and after `applySpend`. The op is
  `key:<ledger id>:<request>`, the key leg comes first, and the coin legs come from `spendLegs`. The PR's tests cover a retry, the
  same tap twice at once, two taps with coins for one, and a race with another device. Probe P2 adds a crash after the batch
  committed (the write went in, the answer was lost): the retry with the same id answers the key, the coins are taken once, and the
  ledger reconciles.
- **Through the API** (P1). A limited guest gets 403 with the sign-up line and keeps its coins. `PAUSE_SHOP` gives 503. Short gives
  402 "You need 100 coins. You have 40." No request id gives 400 "That didn't go through. Try again." A buy and its retry give 200
  `{shop, locker}`, charged once, with `ledgerMismatches` empty.
- **Banned** (P1, through the Worker). The ban gate answers 403 with `x-hc-banned` before the route runs, so nothing is charged.
  (The gate's per-instance "not banned" cache is older and the same for every route.)
- **Never below zero.** `spendGuard` is in the op's own statement. Core's `spendPlan` is short only when coins < price, so the 402
  line can't contradict the count.
- **`SHOP_FREE` never applies.** `keyPrice()` ignores it, and the PR's test buys with `SHOP_FREE` on.
- **The first daily key.** One op per ledger id (`dailykey:<id>`), in the same batch right after the daily op (a `Map` keeps
  insertion order), guarded on this game's daily crate and on it being the account's only one. A second device on the same account
  hits the same op. Guests earn nothing where sign-in is set up (`gameXp`'s `guest`). Only guests merge, so no account's key can be
  moved into another. P4: deleting the account and signing up again with the same email gives the new account its own first key,
  and the old account's key is erased with it, so keys can't be piled up. There's no gift or trade route.
- **No discount or clocks on screen.** Every ribbon, struck price, clock and "during beta" line is conditional on `SHOP.discount` or
  `SHOP.limited` (searched across app, core and server). The Gift and Beta lines lost "limited-time". The e2e checks no
  `.shop-ribbon`, no `.shop-price s` and no `.shop-clock`.
- **The pop-up keeps its size** (`probes/pop-size.cjs`, the app's stylesheet in Chromium). Every line it can show (ask, short,
  bought with 1 or 132 keys, retry, paused, the browsers' network errors, the site gate) measures 288 × 117 at 320 px and 300 × 117
  at 428 px. The phone still (428) matches. Escape or a tap outside while a buy is out waits for the answer.
- **Writing.** The new lines are whole, plain sentences (Shop line, pop-up, crate page, Handbook, terms). The one exception is M1's
  raw browser text.
- **e2e mapping.** `account.ts` is a traced hub, so `node e2e/ci-select.mjs` runs all 136 specs. The PR has the `full-e2e` label,
  and its shop and xp-rewards checks cover the buy, short, and the first daily's key. When I looked, CI was still running (unit in
  progress, e2e shards queued).
- **Neighboring suites on the branch.** `shop-buy`, `rewards`, `ledger` (its 500-op reconciliation), `purchases`, `refunds`,
  `account-data`, `guest-limits`, `kill-switches`, core `shop` and `coin-boost`, and app `handbook` all pass (212 tests).
