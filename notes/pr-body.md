## Tower shop v2, phase A: the shop's rules

Phase A of Eric's approved design ([docs/ideas/tower-shop-v2.md](docs/ideas/tower-shop-v2.md), brought in here with its mockups and sims).
**Full lane** (tickets, odds, stored data): please add `full-e2e`. Decision note: `docs/decisions/2026-12-07-tower-shop-v2-rules.md`.

**What changed**
- Settings: the 20-item catalog (`TOWER_SHOP.items`: price, tier and weight, unlock, `use`, `ready`, `holdMax`/`perClimb`), `carry` 3,
  `sellBack` ½, `scale` (rarer tiers deeper), tickets `{5, 20, 1}`. Unbuilt items are `ready: false` and never show.
- Core: `shopStock(seed, roll, draw, {best, floor})` draws by weight from what's built and unlocked; the refresh's draw shows three new
  ones; "Your hands are full", "You have one"; `sellPrice`.
- Server: the free refresh (`POST /api/tower/shop/refresh`, new column `tower_shop.refreshed`); a buy names its draw; hold 3 and
  `holdMax` in the buy's own statement; selling (`POST /api/tower/shop/sell`, op `tower-sell:…`, never mid-floor); the counter moves on
  every floor's end (won, lost, drawn, counted leave; never a free leave); every item you hold goes into a floor (`Fight.items`, a use op
  per item, a free leave gives each back in one batch).
- App: the seal's page (tier colors, "New items FREE" / "Refreshed", your items on his counter, "Sell for N" in Buy's box), the God
  King's menu lists every item you carried in, the top line's chip shows up to three. `KeptFloor.used` is a list of items.

**What players see**
- 5 tickets a won floor (was 3), 1 more every 20 floors (was 10): 9 at the top (was 12).
- Only built, unlocked items show: a new player sees the Extra Pawn alone (two empty slots) until phase B ships the commons.
- New items after every floor, a loss too, and one free refresh a visit. Hold three; the seal buys any back for half.
- New prices: Extra Pawn 8, Reinforcement Bishop 22, Comeback Knight 22 (still after floor 10), Dice Block 28 (after floor 5).

**Checks changed (old → new)**
- core `tower-shop.test`: tickets 3/10 → 5/20; the counter's tests rewritten for the weighted draw; the cards' exact lines → the design's.
- server `tower-shop.test`: "a loss never re-rolls" → it does; "You're carrying an item" → "Your hands are full"; a locked item →
  not on the counter. `tower-items.test`: the mid-floor buy holds three. Download and schema pins gain `refreshed`.
- e2e "the seal's shop": a new player's one item, two empty slots, the refresh greyed while resting. New: "the seal's shop v2".
- No guard test of Eric's rules changed or removed.

**Split:** Slow Start, Cleanse and Extra Life aren't in phase B's list; I suggest B builds them too.

Tests run: core, server, anticheat and app unit suites; typecheck; e2e (phone) "the seal's shop", "the seal's shop v2", "the piece
items", "the Dice Block". Key-size sheets: director-notes `notes/assets/tower-shop-v2/` (shop, sell, God King's menu, chip).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrNJaJ7ebgQ6j11ziV
