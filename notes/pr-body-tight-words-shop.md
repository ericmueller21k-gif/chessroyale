# Trim the shop's words: shop, buy pop-up, crate pages, coins, checkout, locker

Eric: "a full sweep of things that can be just trimmed from a text standpoint … just ask yourself, is this redundant?" Lane: light (words, one line that scrolls a page to its top, and one ride's name; no price, odds or money logic). One commit a screen, so any line can come back alone.

| Screen | Before | After |
|---|---|---|
| Welcome Crate's page | "Ride · HunChess gold & black" under all 15 rides, each already named "HunChess …" | gone |
| Welcome Crate's page | "Two per account: Welcome Crate 1 is yours on your first visit, Welcome Crate 2 for finishing 25 games in any mode or against any boss. Both open from level 5. Each holds one ride, any of the game's rides, each equally likely (the second never the first's), in HunChess gold and black. They and their rides can't be traded." | "Welcome Crate 1 is yours on your first visit, and Welcome Crate 2 for finishing 25 games in any mode or against any boss. The second never gives the same ride as the first." |
| Shop | "You can buy crates and crate keys with coins." | gone (a sale's line still shows during a sale) |
| Coins | "Tap a price to buy." | gone |
| Every crate's page | "Tap a tier to see its items." | gone |
| Welcome Chest | "Tap a row to see its items." | gone |
| Boss crate choice | "Every 20th level gives you a boss crate: pick whose. It goes into your boss crates and opens like any of them, without tokens or a key." | gone (the row you tapped to get here says it) |
| Checkout | "You'll pay on Stripe's secure page, and then you'll come back here with your coins." | gone ("You'll be redirected to Stripe for payment." stays under Pay) |
| Crate bought | "Added to your crates. You bought a Winter Crate." | "Added to your crates." (the Boss Crate and the bundle still say what you got) |
| Crate Key's pop-up | "Opens one crate." | gone there, still on its card |
| Coin Boost Crate's row | "2.5x coins for 120 minutes of play. Free to open, when you choose." | "2.5x coins for 120 minutes of play." |
| Delete an item | "It's gone for good. This can't be undone." | "This can't be undone." |
| Locker, Boards | "Pick the board you play on. Only you see your choice." | "Only you see your board." |
| Everywhere his ride is named | "Puddles's Mower" | "Puddles' Mower", like "Puddles' Boss Crate" |

**Suggestions for Eric, not changed:**

| Screen | Now | Suggestion |
|---|---|---|
| Purchases | The rule for returning items is said twice: in the refunds paragraph and again under ITEM RETURNS. | Say it once, under ITEM RETURNS. These are refund words, so it's his call. |
| Shop's cards | "A crate with special rewards." and "A classic crate with a variety of rewards." | Drop both: they say little, but they come from his mockup. |

**Also fixed:** the boss crate choice opened 106 px down on a 360x640 phone, with the shop's tabs off screen. It opens at its top now, as a crate's page does.

**Worth a look:** the coins window keeps an empty line above its packs, because messages show there and the packs must not move.

**Changed checks**, in `e2e/shop.spec.ts` unless named; none guards a rule in `eric.md`, though the file holds guards:
- Twice, "You can buy crates and crate keys with coins." is visible → the special offer is visible.
- Added: "the boss crate choice opens at its top from a scrolled list", at 360x640 (it fails without the fix: 106 px down).
- Four checks and one test title say "Puddles' Mower" in place of "Puddles's Mower" (`shop.spec.ts`, `shop-room.test.ts`, `internal-handbook.test.ts`, `crates.test.ts`).
- A bought Winter Crate says "Added to your crates.You bought a Winter Crate." → "Added to your crates."

**Tests here:** typecheck; four unit files (97 tests); 14 shop, coins and Stripe e2e runs and the Welcome Chest spec on phone and computer; the Welcome Crate spec (phone only). After the follow-ups: typecheck, ten unit files (296 tests), and in e2e "Show unowned" (a guard, unchanged) and the 20th level's boss crate on phone and computer, the new test and Puddles' greenhouse on the phone. Shop, coins, checkout, delete, a crate's page, the Welcome Crate and the boss crate choice were looked at in all eight key sizes. Stills: branch `stills/tight-words-shop`. The Mower's id is unchanged and nothing is stored or looked up by its name; its measured hash in `ride-cells.ts` is new because it covers the whole file, and its drawing is the same. Note: `docs/decisions/2026-12-24-shop-words.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw2jyvFbtXdUvYfjyN
