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

## The blue buy pop-up (Dec 13, Eric: "same kind of blue visual style")

Every Shop pop-up (each crate, the bundle, the Crate Key, "Buying opens soon") is now the crate screens' blue window (`ff-window
locker-dialog`, the reward card's CSS). A buy shows the item's name and art, a line, your coins / price / after, what it gives, then
▶ Buy / ▶ Cancel. Short of coins: "You need N more coins.", the after row a dash, Buy grayed. Bought: "Added to your crates." (the bundle:
"…crates and keys."; the key: "Added to your keys.") and what you got (the bundle's roll), the rows as a receipt, ▶ Go to Crates / ▶ Done.
No animation; one box size through every step. Decision: `docs/decisions/2026-12-13-blue-buy-pop.md`; area page `docs/areas/shop.md`.

**Changed checks (e2e/shop.spec.ts), old → new:**
- "crates and the bundle": "You bought a Winter Crate. It's in your Crates." → `.shop-pop-say` "Added to your crates.You bought a Winter
  Crate."; bundle "You got 3 crate keys… They're in your Crates." → "Added to your crates and keys.You got 3 crate keys…"; Boss Crate
  "You bought …'s Boss Crate. It's in your Crates." → "Added to your crates.You bought …'s Boss Crate." Added: the rows (your coins,
  price, after) asked and bought.
- "the Shop tab's page": the bundle's "…or You need 400 coins." → "…or You need N more coins."; the key short (refused and before the
  tap) "You need 100 coins. You have 40." → "You need 60 more coins."; bought "You bought a Crate Key. You have 1/2/3 crate key(s)." →
  "Added to your keys.You have 1/2/3 crate key(s) now." Added: the pop-up is the blue window, the short rows (40, price, dash), and the
  key's pop-up keeps its box asked → short → bought. Removed: none.

**Tests:** typecheck; app unit tests (254 files, 3,615 pass); the two changed shop.spec tests on phone and desktop. Key-size sheets
(bundle asked light and dark, short, bought crate, key and bundle): branch `stills/blue-buy-pop`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJYAHkkSobUqH4rYW
