## The seal's shop: the new layout, every item drawn, his lines, Extra Time 5 minutes, sounds and ticket piles

Eric, Dec 7 and 8 (the layout mockup: "Those mockups look fine."). The area page (`docs/areas/battle-tower.md`) has the details.

### What a player sees
- **The new layout** on every size: the seal's bubble comes from his mouth, the chosen item's details sit under the shelves, and an
  **Inventory** box holds your three slots with **Buy for N** (Sell for your own item) and **Refresh items 1/1** side by side. "More
  items unlock as you climb." is gone. A phone stacks the same boxes. Two columns now start at an 800 px box (was 860).
- **Every item drawn** (13 new icons) in the shop, the match's top bar, the God King's menu and the dice line.
- **The seal's lines** fit a stocked shop. His stray gold chin strap and floating whiskers are removed.
- **Extra Time adds 5 minutes** (was 30 seconds).
- **A purchase chime**, and on a won floor, after the XP bar, every ticket flies into piles of 10 with a riffle each.

### Checks changed (old → new)
- `e2e/battle-tower.spec.ts` "an admin's Win this match": `.tk-fly` count `Math.min(6, floorTickets(1))` → `floorTickets(1)`, plus
  the piles and that the rewards were done before the first ticket flew.
- `e2e/battle-tower.spec.ts` (the God King's menu): "Adds 30 seconds to your clock." → "Adds 5 minutes to your clock."
- `packages/app/test/boss-clock.test.ts`: `+ 30_000` → `TOWER_SHOP.extraTimeSeconds * 1000`.
- `e2e/battle-tower.spec.ts` "the seal's shop" and "v2": the refresh button's words `/New items/`, `/^New items\s*FREE$/` →
  `/^Refresh items\s*1\/1$/` (and `0\/1` after a refresh).
- Added: every shelf item draws an icon; the Inventory label; Buy and Refresh side by side at one size; the bubble at his mouth.
  `packages/app/test/tickets-sounds.test.ts`.
- None of these guards one of Eric's standing rules.

### Stills
On `claude/director-notes`, `notes/assets/tower-shop-icons/`. The 900 x 700 key-size cell is the shop page alone in that window's
measured box, because the town's tower tap failed at that size in the helper's harness (to look into).
