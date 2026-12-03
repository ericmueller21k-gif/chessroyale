## Crate keys for coins

The economy review's first change, plus its "key with a new account's first daily crate". Decision: `docs/decisions/2026-12-03-keys-for-coins.md`.
**Lane: full** (coins and wallets): `full-e2e` and an independent review (branch `review/keys-for-coins`: M1 and S1-S3 fixed here). Stills: branch `stills/keys-for-coins`.
### What changed
- **Server:** `buyKey` (accounts.ts), `POST /api/shop/key {request}`: one key for `keyPrice()` (100) coins, earned first (`applySpend`), one
  op `key:<ledger id>:<request>`, one D1 batch; a retry answers the first buy; two taps are two buys, each paid or refused; short is a 402
  with "You need 100 coins. You have N."; no request id refused; `PAUSE_SHOP` refuses it. `SHOP_FREE` never applies to keys.
- **App:** the Crate Key card's price opens the shop's pop-up ("Buy a Crate Key for 100 coins?" Buy / Cancel); short grays Buy; bought:
  "You bought a Crate Key. You have N crate keys." with Go to Crates / Done. Other cards keep "Buying opens soon." The pop-up keeps one
  request id until the server answers (`buyCrateKey(request)`): after a lost answer the next tap is the same buy (review M1).
- **Settings:** `SHOP.discount` 0.5 → 0, `SHOP.limited` [gift, beta] → [], new `XP.firstDailyKeys` 1 (`firstDailyKeyOp`, op `dailykey:<ledger id>`).
- **Words:** Handbook, terms, internal handbook, the crate page's no-key line; `docs/areas/shop.md`, `payments.md`. The decision note now
  says bought coins pay for keys too once packs sell (Eric's payments design; review S1).
### What players see
- The Crate Key card buys a key for 100 coins after a confirm; the coin count drops and the key is in Crates.
- A buy whose answer is lost on the way: "We couldn't reach the server. Tap Buy to try again." and the right coin count; Buy again never
  buys a second key. The pop-up keeps its size with that line (288 × 117 at 320 px, 300 × 117 at 428).
- No "50% OFF" ribbons, struck prices or "Limited" clocks; the Gift and Beta lines drop "limited-time".
- Under the Shop's tabs: "You can buy crate keys with coins now. The rest of the shop opens soon."
- A new account's first daily reward has a crate key ("Daily reward: +1 Winter Crate · +1 crate key").
- Handbook: "A crate key costs 100 coins in the Shop, about $1.00. Crates aren't sold for coins yet." Refunds: "Crate keys can't be
  returned." Terms: "Crate keys are sold for coins in the Shop. Crates aren't on sale yet." Crate page: "…the Shop sells them for 100 coins."
### Tests
Typecheck passes; app and server unit tests pass (5,539; all packages 8,101 before the review's fixes). e2e locally, phone and computer:
shop.spec "the Shop tab's page" (with the lost answer) and "the shop has no Shop title", xp-rewards "the daily reward" and "a level-up". Eric's guard tests: none touched.
### Test checks changed (old → new)
- `rewards.test.ts`: first-daily rewards gain `dailyKeys: 1`; the first daily crate opens with its key, the next day's is refused, items
  1 → 2. New: the first daily key once ever, none for an account with a daily before. `shop-buy.test.ts`: new "buying a crate key".
- `core shop.test.ts`, `coin-boost.test.ts`: new checks (no discount or clocks, the price, the short line, the daily line with a key).
- `handbook.test.ts`: the old "A key will cost 50 coins…" and terms lines → the new ones; new: "Crate keys can't be returned." (S2).
- New `app/test/key-buy.test.ts` (the review's probe as a test): both answers lost → our line, coins read again, the same id's retry
  charges nothing more; a 402 and a 500. `guest-limits` and `kill-switches`: `/api/shop/key` refused for a guest and while resting (S3).
- `shop.spec.ts`: "50% off during beta" → the new line; ribbons, struck prices and the clock → none; new: the key's buy (short, bought,
  Keys × 1) and both answers lost (the line, coins read again, the retry under the same id: "You have 2 crate keys.", charged once).
- `xp-rewards.spec.ts`: the daily card gains the key; the level-up account gets an earlier daily; the no-key line → the new one.
- **Main merged (#1204, Dec 3; `905e8dc6`):** `xp.ts` (server, core) keeps both imports and both reward fields (`dailyKeys`, `wait`); `e2e/helpers.ts` keeps `setCoins` and `hadDailyBefore` beside main's `showSoloCoins` (one `pageAccountId`); `xp-rewards.spec` runs #1204's levels-wait test from an account with a daily before, with the Shop's no-key line; the Handbook keeps "the Shop sells keys for coins" and "Boss battles that earn coins…"; `rewards.test.ts` #1204's levels-wait and S2 tests: keys 0 → `XP.firstDailyKeys` (a device game still pays the daily, so a new account's first key too). Typecheck, 15 unit files and 5 e2e on phone pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrtzHPo8aQdnNkGcQ5
