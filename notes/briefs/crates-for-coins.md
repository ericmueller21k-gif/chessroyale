# Open the rest of the Shop: crates and the bundle for coins. Opus, xhigh (coins, wallets, odds). Full lane.

Eric, Dec 13: "Can we open up buying now? When I click to buy something, it says buying opens soon." Today the Shop tab sells only the
Crate Key for coins (Dec 3, docs/decisions/2026-12-03-keys-for-coins.md; `buyKey`, POST /api/shop/key, `KeyPop` in Shop.tsx). Every other
price there (the Boss, HunChess, Gift and Beta crates, and the Crate + Key Bundle) says "Buying opens soon." (Shop.tsx `POP.soon`). Make them
all sell for coins, built the way the key is.

Read first: notes/briefs/rules-common.md, CLAUDE.md, .claude/LESSONS.md, docs/rules/writing.md, docs/rules/eric.md, docs/areas/shop.md,
docs/areas/payments.md (spends: earned coins first, `applySpend`), the crates' area page, the Dec 3 decisions on keys, and the payments
design's section 8 (docs/decisions/2026-11-17-payments-design.md). Run `node scripts/impact.mjs` on the files you plan to touch.

## What to build
- **Each crate card's price** opens a pop-up like KeyPop: "Buy a <crate> for N coins?" Buy / Cancel (short of coins: say how many you have,
  Buy grayed); bought, the coins drop, the crate goes into the inventory unopened, with Go to Crates / Done. Prices: `SHOP.prices`
  (hunchess 50, gift 75, beta 75, boss 200) through one price function as `keyPrice()` (never `SHOP_FREE`, no struck-through price).
- **The Boss Crate** ("A random boss's crate. Opens without a key."): a random boss among those whose crates exist, rolled on the server.
- **The bundle** (400): 3 keys and 3 random crates, each crate a Mythic Crate with `SHOP.bundleMythicChance` (0.05), the rest drawn from
  the crates the shop sells. Rolled on the server, in the same transaction. Say which crates it draws from in the decision note, and make
  the shop's wording and the Handbook match exactly what it does (odds shown where the game shows other odds).
- Server: one transaction per buy (all or nothing), `applySpend`, a ledger op per buy keyed by the request id (`<kind>:<ledger id>:<request>`),
  a retry answers the first buy and charges nothing again, short of coins is a 402, guests refused (as the key). `isPaused(env, "shop")`
  covers the new routes. Anything rolled is rolled once and stored with the buy, so a retry can't reroll.
- The shop line "You can buy crate keys with coins now. The rest of the shop opens soon." becomes true again (e.g. drop the second sentence).
- Check the crates you sell can really be opened today (contents, keys) and the Gift and Beta crates hold what their lines say. If a crate
  can't be opened or sold honestly yet, leave that one card on "Buying opens soon" and tell the director why.

## Checks
Typecheck, the unit tests of packages you touched: buy once per request, two at once charge once, short of coins, a guest refused, earned
coins go first, the bundle's roll stored and never rerolled, and the Mythic chance over many seeds. The shop's e2e spec plus one focused check
in it (buy a crate, it appears unopened in Crates). Key-size sheet of the new pop-up (`node scripts/key-sizes.mjs`) on branch stills/crates-for-coins.
Short decision note docs/decisions/2026-12-13-crates-for-coins.md; update docs/areas/shop.md. List every changed check old -> new.

Branch `claude/crates-for-coins` from main. Push work in progress at each real step. Write the PR body to notes/pr-body-crates-for-coins.md
on claude/director-notes. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message with the head sha. Commit messages end
only with your Claude-Session line. American English.

## Addition (Eric, Dec 13, sent to the helper by message)
One buy pop-up for every Shop item (each crate, the bundle and the Crate Key, replacing KeyPop's white box) in the Coins window's blue style
(reuse CoinDialog's look): the item's art, its name, the cost, your balance now and your new balance after; confirm and Cancel; short of coins:
how many more you need, confirm grayed; done: "Added to your crates" with Go to Crates / Done. No animation. One box size through every state.
