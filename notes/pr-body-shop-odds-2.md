# Shop: after a price changes on an open page, every total is right

Branch `claude/shop-odds-2`, from main after #1752: its review's two follow-ups.

**What a player sees**
- A page left open while a sale starts or ends: once a buy is refused for its price ("The price is 100 coins now. You weren't charged."),
  every price on the page is the new one. "Crate and its key" and the coin packs' "opens N crates with keys" used to keep old prices.
- When a sale ends that way, its "50% OFF" ribbons and the "50% off during beta" line go too: they show only while a price is struck through.
- Nobody was ever charged a price they weren't shown, and that hasn't changed. Nothing moves, and today (no sale) every
  screen looks the same, so there are no stills.

**How**
- A buy refused for its price answers `prices` too: everything sold for coins (core `shopPrices`). `account.ts` keeps them all, and
  `priceNow` and `itemPrice` read from the same list. `cratesFor` counts with the page's prices.
- An answer with only `price` (a server from before) still works as it did.
- Not covered: a page with no refused buy shows its own prices until one is refused or it's reloaded.

**Changed checks (old → new)**
- `shop-buy.test.ts` and `champion-shop.test.ts` (server): a refusal's body `{ message, price }` → `{ message, price, prices }`.
- `scoresheets.spec.ts`, the walrus's Forge: the town opens with `?coinsales`; added, "To buy these coins" follows the price up and back.
- Added in `key-buy.test.ts`: a sale that ends and one that starts with the page open. Both fail without either half of the fix.
  No price is struck through after either one, which is what the ribbons and the line go by.

**Local:** typecheck clean; 1,302 unit tests in the 75 files around the shop and accounts; e2e of the Forge, champion buys, the price
that changed and the Shop tab (16 passed, phone and desktop). An app built with a 50% sale against a server without one: after one
refused buy, 7 ribbons → 0, 7 struck prices → 0, "Crate and its key" 88 → 175, and no card, price or line moved by a pixel.

**Lane:** targeted. Note: `docs/decisions/2026-12-24-all-prices-told.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLq88oTfkmC4ibSHs
