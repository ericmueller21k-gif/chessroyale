# The Battle Tower's shop, redrawn as a stand

Eric, Dec 30: "New shop looks much better." Prices, odds, rules, the server, the sounds and the seal's lines are unchanged.

**What a player sees change**
- The seal is behind a gold-topped counter, in front of the tower lobby's wall. His three items are in glass cases.
- Each case has its own Buy with the price, and one tap buys. Choosing an item first is gone. A greyed Buy says why.
- Each of your three items has its own Sell with its price. A tap on the item has the seal say its name and what it does.
- Nothing changes place on a buy, a sale, a refresh or a closed shop. With no climb open, the cases are shuttered.

**Words** (all six languages): new "New items" (it replaces "Refresh items"), "Buy" and "Sell". "New items come in after every floor." is gone, as on the drawing. Four German item lines are shorter, to fit a small phone.

**How:** `TowerShop.tsx` and its part of `tower.css` are rewritten. The item icon's glow is removed, as only the old shop drew it, so the icons in battles look the same.

**Changed checks** (`e2e/battle-tower.spec.ts`, the three seal-shop tests; none guards a rule in `eric.md`)
- `.tws-slot` and one "Buy for" the chosen item → `.tws-case`, each with its own Buy, price, name, tier and line.
- Choose a slot, then Buy → one tap on the case's Buy. Sell in Buy's box, and a tap back to Buy → each item's own Sell; a tap has the seal say its line.
- "Refresh items" → "New items"; "Inventory" → "Your items".
- Buy and refresh side by side in one size → removed, as they are no longer a pair.
- The bubble inside the seal's box → between the top row and the counter. New: his feet are under the counter's top.
- The boxes of the shelf, Buy and refresh → every part's box is the same after a buy, with hands full, a tap on an item, a sale and the refresh.
- Closed: `.tws-slot` and `.tws-inv` hidden → `.tws-case` and `.tws-bag` hidden.

**Checked here**
- Typecheck, 81 unit tests, and in e2e the shop's three tests, the piece items and the tower tutorial.
- By hand: all 8 key sizes, six languages, light and dark (same colors), the keyboard, and reduced motion (only the old 240 ms fade plays).
- Not run here: the full e2e suite. `Glyph.tsx` is a shared foundation, so this PR runs every spec. Not checked on a real phone.

Stills: branch `stills/tower-shop`, folder `stills/`. Lane: targeted. Decision: `docs/decisions/2026-12-30-tower-shop-stand.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv2wrD1a8HCWgg19sn
