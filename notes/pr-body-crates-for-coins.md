Title: Crates and the Crate + Key Bundle sell for coins

Eric, Dec 13: "Can we open up buying now?" The Boss, Winter and Beta crate cards and the bundle now sell for coins, built as the key is:
`POST /api/shop/crate {offer, request}` (accounts.ts `buyShopCrates`), core's `offerPrice` (never `SHOP_FREE`), `applySpend` (earned coins
first), one op per tap (`crate:`/`bundle:<ledger id>:<request>`), short of coins a 402, guests refused, `PAUSE_SHOP` covers it. The Boss
Crate's boss (`rollShopBoss`: every boss's crate evenly, an admins-first boss's for admins only) and the bundle's crates (`rollBundle`: each
Mythic 5%, else Winter or Beta evenly) are rolled once on the server and stored as the op's legs, so a retry answers them. Each offer keeps
its own request id after a lost answer (account.ts `buyInShop`, shared with the key). Note: docs/decisions/2026-12-13-crates-for-coins.md.

**Player-visible**
- Each price opens one buy pop-up (`BuyPop`, was `KeyPop`): "Buy a Winter Crate for 75 coins?" / "Buy a Boss Crate for 200 coins?" /
  "Buy the Crate + Key Bundle for 400 coins?", with a line under it: "It opens with a crate key." / "It's one of 11 bosses' crates, each as
  likely, and opens without a key." / "You get 3 crate keys and 3 crates. Each crate has a 5% chance of being a Mythic Crate. Otherwise it's
  a Winter Crate or a Beta Crate, each as likely." Bought: "You bought a Winter Crate. It's in your Crates." / "You bought Babur's Boss
  Crate. …" / "You got 3 crate keys, a Mythic Crate and 2 Winter Crates. They're in your Crates.", with Go to Crates / Done.
- The "Gift Crate" card is named **Winter Crate** (what it sells, as Crates names it). The **HunChess Crate stays "Buying opens soon."**:
  no HunChess crate exists (its look is only the Welcome Crate's).
- Under the tabs: "You can buy crates and crate keys with coins." The Mythic Crate's page, none held: "You have none. The Shop's Crate +
  Key Bundle can give you one."
- Handbook, Crates and items: "Each crate opens with one key, except a boss's crate, which needs none." and two bullets with each price
  and the odds above; Coins and prices: "Crates cost 75 to 200 coins, and the Crate + Key Bundle 400 coins". Terms: "Crates and crate keys
  are sold for coins in the Shop." (dated December 13).

**Changed checks (old → new)** (no guard of eric.md is edited)
- shop.spec "the Shop tab's page": the line under the tabs (both it and "the shop has no title"); card names "Gift Crate" → "Winter Crate";
  "Buying opens soon" tapped on the Boss Crate → on the HunChess Crate; the bundle's tap "Buying opens soon" → its buy pop-up and odds line.
- shop.spec "the Mythic Crate": "None can be earned yet" → "You have none. The Shop's Crate + Key Bundle can give you one."
- handbook.test: "Crates aren't sold for coins yet." → the crates' prices; the terms' "Crates aren't on sale yet." → "Crates and crate keys
  are sold for coins in the Shop."
- Added: core shop.test (prices, cards, Boss Crate pool, the Mythic chance over 20,000 seeds, the words), server crate-buy.test (8: once
  per tap, two at once, short, earned first, roll stored and never rerolled, opens), guest-limits and kill-switches list the route, app
  key-buy.test (ids per offer), handbook.test (odds), shop.spec "crates and the bundle for coins". Removed: none.

**Tests:** typecheck; core + server + app unit tests, 446 files, 6,846 pass; locally the three changed shop.spec tests on phone and
desktop, the new one 3 times on each. Key-size sheets (bundle asked and bought, Boss Crate dark, Winter bought): branch
`stills/crates-for-coins`. **Lane:** full (coins, wallets, odds): add `full-e2e`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJYAHkkSobUqH4rYW
