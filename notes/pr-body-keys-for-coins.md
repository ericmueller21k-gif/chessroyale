## Crate keys for earned coins

The economy review's first change ("Put one working card in the Shop: Crate Key, 100 coins, earned coins only, no ribbon"), plus its
"a key with a new account's first daily crate". Decision: `docs/decisions/2026-12-03-keys-for-coins.md`.

**Lane: full** (coins and wallets): needs the `full-e2e` label and an independent review.

### What changed

- **Server:** `buyKey` (accounts.ts) and `POST /api/shop/key {request}`. One key for core's `keyPrice()` coins (`SHOP.prices.key` after
  `SHOP.discount`: 100), whatever `SHOP_FREE` says. Earned coins first through `applySpend`, one ledger op `key:<ledger id>:<request>`
  (reason `key`), one D1 batch. A retry of a tap is answered as the first buy before anything is planned. Two taps are two buys, each paid
  in full or refused. No request id: refused. Short: a 402 with "You need 100 coins. You have N.". `PAUSE_SHOP` refuses it.
- **App:** the Crate Key card's price opens the shop's pop-up: "Buy a Crate Key for 100 coins?" with Buy and Cancel. Short greys Buy and
  shows the short line. While the buy is out both buttons are greyed, a second tap does nothing and a close waits for the answer. Bought:
  "You bought a Crate Key. You have N crate keys." with Go to Crates and Done; the coin count drops; the key is in the locker. Every other
  card still says "Buying opens soon."
- **Settings:** `SHOP.discount` 0.5 → 0 (no "50% OFF" ribbons or struck prices: a price that was never charged is a deceptive former-price
  comparison, 16 CFR 233.1). `SHOP.limited` ["gift", "beta"] → [] (nothing rotates, so the clocks were untrue; the Gift and Beta crates'
  lines drop "limited-time" too). `XP.firstDailyKeys` 1 (new).
- **A new account's first daily crate comes with a key:** `firstDailyKeyOp` (rewards.ts), op `dailykey:<ledger id>`, reason `daily-key`,
  in the game's XP batch after the daily op, guarded on this game's daily crate going in and being the account's only one ever. Accounts
  whose daily rewards began before today get none. The reward card: "Daily reward: +1 Winter Crate · +1 crate key" (`XpRewards.dailyKeys`).
- **Words:** the Handbook ("A crate key costs 100 coins in the Shop, about $1.00. Crates aren't sold for coins yet."; crates: "the Shop
  sells keys for coins"; XP: the first daily's key), the terms ("Crate keys are sold for coins in the Shop. Crates aren't on sale yet."),
  the internal handbook (regenerated), and the crate page's no-key line ("You need a crate key to open one. Every other level gives you
  one, and the Shop sells them for 100 coins.").
- **Docs:** `docs/areas/shop.md` ("The Crate Key for coins", "A new account's first daily crate comes with a key", the Shop page's
  discount and clocks), `docs/areas/payments.md` (the spend path, the public pages, the tests).

### What players see

- The Shop's Crate Key card buys a key for 100 coins after a confirm. Short of coins, the pop-up says how many you need and have.
- No "50% OFF" ribbons, struck prices or "Limited" clocks; every card shows its full price.
- The line under the Shop's tabs: "You can buy crate keys with coins now. The rest of the shop opens soon."
- A new account's first daily reward has a crate key, so its first crate opens.
- The Handbook, the terms and the crate page's no-key line say keys sell for coins.

### Test checks changed (old → new)

Eric's guard tests (`docs/rules/eric.md`): none touched.

- `packages/server/test/rewards.test.ts`: the first daily's rewards gain `dailyKeys: 1` and holdings one more key ("once a day", "two
  games at once", "the daily reward's XP can be the level-up's", PAUSE_REWARDS); "crates need keys": the first daily crate now opens
  with its key, and the next day's crate (no key) is the one refused (was: the first daily crate refused); items 1 → 2. New: the first
  daily key once ever, none on a replay or the next day, none for an account with a daily before.
- `packages/server/test/shop-buy.test.ts`: new "buying a crate key" (enough with SHOP_FREE on, short, a retry, two taps at once three ways,
  another device's buy between the read and the write, no request id, a failed write).
- `packages/core/test/shop.test.ts`: new (no discount or clocks, the key's price, the short line). `coin-boost.test.ts`: new daily line.
- `packages/app/test/handbook.test.ts`: "Crate keys and crates go on sale for coins soon. A key will cost 50 coins, about $0.50." → "A
  crate key costs 100 coins in the Shop, about $1.00. Crates aren't sold for coins yet."; the terms' "Crate keys and crates aren't on sale
  yet." → "Crate keys are sold for coins in the Shop. Crates aren't on sale yet."
- `e2e/shop.spec.ts`, "the shop has no Shop title…": "Everything in the shop is 50% off during beta." → the new line.
- `e2e/shop.spec.ts`, "the Shop tab's page": a ribbon and a struck price on every card → none, each at its full price; the clock on
  `SHOP.limited`'s cards and its pop-up → no clock; "Buying opens soon" and the Escape-at-mount check moved from the key's price to the
  Boss and HunChess cards' (the key's price buys now); the 1366 × 768 fit check no longer looks at ribbons. New: the key bought (the
  server's short refusal, short before the tap, a key bought: coins drop, Keys × 1 in Crates), nothing moving throughout.
- `e2e/xp-rewards.spec.ts`: the daily card "+1 Winter Crate" → "+1 Winter Crate · +1 crate key" with the key's ×1 and the locker's key;
  the level-up test's account gets an earlier daily first (`hadDailyBefore`, new helper) so its counts and the locked crate stay; the
  no-key line → the new one.
- New e2e helpers: `setCoins`, `hadDailyBefore` (`e2e/helpers.ts`).

### Notes for the review

- The solo farm (payments.md, Open items) can now turn its coins into about 2 more keys a day. Keys are cosmetic; it waits for the same fix.
- `SHOP_FREE` stays on for the hidden catalog (God King effects, chat packs); keys never read it.
- Keys aren't item returns: returns read only `shop` legs.
