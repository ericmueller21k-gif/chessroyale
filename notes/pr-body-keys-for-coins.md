## Crate keys for earned coins

The economy review's first change, plus its "key with a new account's first daily crate". Decision: `docs/decisions/2026-12-03-keys-for-coins.md`.
**Lane: full** (coins and wallets): add `full-e2e` and an independent review. Stills: branch `stills/keys-for-coins` (phone 428, computer 1440).
### What changed
- **Server:** `buyKey` (accounts.ts), `POST /api/shop/key {request}`: one key for `keyPrice()` (100) coins, earned first (`applySpend`), one
  op `key:<ledger id>:<request>`, one D1 batch; a retry answers the first buy; two taps are two buys, each paid or refused; short is a 402
  with "You need 100 coins. You have N."; no request id refused; `PAUSE_SHOP` refuses it. `SHOP_FREE` never applies to keys.
- **App:** the Crate Key card's price opens the shop's pop-up ("Buy a Crate Key for 100 coins?" Buy / Cancel); short grays Buy; bought:
  "You bought a Crate Key. You have N crate keys." with Go to Crates / Done. Other cards keep "Buying opens soon."
- **Settings:** `SHOP.discount` 0.5 → 0, `SHOP.limited` [gift, beta] → [], new `XP.firstDailyKeys` 1 (`firstDailyKeyOp`, op `dailykey:<ledger id>`).
- **Words:** Handbook, terms, internal handbook, the crate page's no-key line; `docs/areas/shop.md`, `payments.md`.
### What players see
- The Crate Key card buys a key for 100 coins after a confirm; the coin count drops and the key is in Crates.
- No "50% OFF" ribbons, struck prices or "Limited" clocks; the Gift and Beta lines drop "limited-time".
- Under the Shop's tabs: "You can buy crate keys with coins now. The rest of the shop opens soon."
- A new account's first daily reward has a crate key ("Daily reward: +1 Winter Crate · +1 crate key").
- Handbook: "A crate key costs 100 coins in the Shop, about $1.00. Crates aren't sold for coins yet." Terms: "Crate keys are sold for
  coins in the Shop. Crates aren't on sale yet." Crate page: "You need a crate key to open one. Every other level gives you one, and the
  Shop sells them for 100 coins."
### Tests
Typecheck and all unit tests pass (8,101). e2e run locally, phone and computer: shop.spec "the Shop tab's page" and "the shop has no
Shop title", xp-rewards "the daily reward" and "a level-up". Eric's guard tests: none touched.
### Test checks changed (old → new)
- `rewards.test.ts`: first-daily rewards gain `dailyKeys: 1` and one more key; "crates need keys": the first daily crate opens with its
  key, the next day's (no key) is refused, items 1 → 2. New: the first daily key once ever, none for an account with a daily before.
- `shop-buy.test.ts`: new "buying a crate key" (enough with SHOP_FREE on, short, retry, two taps at once, a race, no request id, D1 down).
- `core shop.test.ts`, `coin-boost.test.ts`: new checks (no discount or clocks, the price, the short line, the daily line with a key).
- `handbook.test.ts`: "Crate keys and crates go on sale for coins soon. A key will cost 50 coins…" → the new Handbook line; the terms'
  "Crate keys and crates aren't on sale yet." → the new terms line.
- `shop.spec.ts`: "50% off during beta" line → the new line; "the Shop tab's page": ribbons, struck prices and the clock's pop-up → none;
  "Buying opens soon" and Escape-at-mount moved from the key's price to the Boss and HunChess cards'; new: the key's buy (server short,
  short before the tap, bought: coins drop, Keys × 1). Stills block: 428 size and the pop-up added.
- `xp-rewards.spec.ts`: the daily card gains the key; the level-up test's account gets an earlier daily (`hadDailyBefore`) so its counts
  stay; the no-key line → the new one. New helpers: `setCoins`, `hadDailyBefore`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrJ2M6MV7bTvwGCJRr
