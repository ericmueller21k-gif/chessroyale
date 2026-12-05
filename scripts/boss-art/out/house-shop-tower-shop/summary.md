# Boss art: house-shop-tower-shop

- Model claude-opus-5-5, effort high, adaptive thinking. 19 turns, 7 renders.
- Spend: **$1.43** of the $10 cap (40 input, 100,916 cache-write, 976,361 cache-read, 36,649 output tokens).
- Finished: it called done.
- The drawing: scripts/boss-art/out/house-shop-tower-shop/house-shop-tower-shop.ts.
- Previews: scripts/boss-art/out/house-shop-tower-shop/preview/ (GIFs, the frame sheet, the comparison). Each look it took: scripts/boss-art/out/house-shop-tower-shop/looks/.

## Its notes

I've added the seal's shop to the east side of the lobby: a shelf with its sign on row 1 and a glass-fronted counter on row 3, the mirror of the clerk's side. Nothing that was already drawn changed. I looked at `review-shop-counter`, `review-shop-shelf`, `idle` and `review-room-people` at 1x, plus two 2x close-ups of the people view. Every check in the brief held: both heads and bow ties show over their counters, the sign's face is blank and reads over the seal, the board and the elevator are fully clear, the way from the door is open, and the two sides balance. The render tool warns that a pixel touches the frame's edge in `idle` and `review-room-people`. That's the room still's front row being cut off at the bottom, which the original lobby already had (its maker noted it).

Every addition is under `// ==== The shop (Dec 5)`: the pieces after the clerk's counter, the places after `at("counter", …)`, the seal's exports after `SHOP_TOWER_CLERK_AT`, and the review views before and after `HOUSE_SHOP_TOWER_SHOP`.

**`shop-counter`**: 3 x 1 squares (columns 6–8, row 3, facing south).
- **Size:** 111 x 45 px, foot (55, 41).
- **Body:** 30 px tall (y 12–41), the same height as the clerk's desk: a slate top seen a little from above, a gold top edge, the same gold Deco zigzag band, then a glass display case (x 4–106, y 26–37) in a gold frame with three panes.
- **Inside the case:** tiny jars (red, green), two little bottles, a red box tied with a gold ribbon, small cream boxes and a pale glint on each pane.
- **Below:** a gold-lined slate plinth and the soft ground shadow.
- **On its top:** a red jar with a gold lid at x 60–66, about 8 px over the counter's top and clear of the seal's face. A gold-banded wooden crate at x 84–99 (column 8), 10 px tall.
- No coins, gems, icons or letters.

**`shop-shelf`**: 3 x 1 squares (columns 6–8, row 1).
- **Size:** 111 x 85 px, foot (55, 81). It's exactly 80 px tall from its foot (y 2–81), so it stays under the "Best floors" board with a few pixels of wall between.
- **Shelf unit:** slate with a stepped gold cornice, two bays split by a gold-lined post, two open shelves with gold lips and a closed slate cupboard below with little gold knobs. The seal's head covers only the cupboard's bottom few pixels.
- **Goods:** a few small things per bay: jars of jam, herbs and honey with glints, amber, green and clear bottles, cream boxes, and two boxes tied with gold ribbon.
- **Sign:** a gold-framed board on two gold posts, 63 x 28 px at (24, 3), centered over the shop. Its face is blank cream, inside a white and cream bevel like the board's header plate.
- **Sign face:** `SHOP_TOWER_SHOP_SIGN = { x: 29, y: 8, w: 53, h: 18 }` in `shop-shelf`'s pixels, centered on x 55.

**Palette keys added** (at the end of `PALETTE`):
- `R` #b4473a, a warm red (jam, wrapped boxes), and `r` #7c2e27, its shade.
- `t` #7fa483, a sage green (herbs, a bottle), and `T` #56775c, its shade.
- The glass uses the room's existing `v`/`V`/`W`.

**Layout:** `at("shop-shelf", 6, 1, true)` and `at("shop-counter", 6, 3, true)`.

**Exports:**
- `SHOP_TOWER_SHOP_SIGN`
- `SHOP_TOWER_SHOPKEEPER = [{c:6,r:2},{c:7,r:2}]`
- `SHOP_TOWER_SHOPKEEPER_AT = [6.5, 2.4]`

**Review views (not for the game):**
- **`review-room-people`:** the room still with the clerk at (2.5, 2.4) and the clerk mirrored at (6.5, 2.4), each drawn after rows 0–2 and before the row-3 counters. His frame is turned into keys by color, under a review-only palette (`PALETTE` plus his colors).
- **Palette swap:** `HOUSE_SHOP_TOWER_SHOP` now uses that review-only palette; the game's pieces still use `PALETTE`.
- **Extra close-ups:** I also added `review-people-shop` and `review-people-clerk`, 2x crops of the people view, to compare the two sides.
- **Import to leave out:** the clerk's import sits at the top of the file, marked review-only. Don't copy it into the game's file.

**Things you might want to change:**
- The goods in the case are very small (4–9 px) so they stay calm; at 1x they read as little jars and boxes behind glass.
- The jar on the counter is red jam. It could be honey (`l`/`g`) if it should be quieter.
- The sign has no crest over it, because of the 80 px height limit.
