# The Battle Tower's lobby: the seal's little shop, across the room from the clerk's counter

You are adding to a **room**, not drawing a boss: the ground-floor lobby of the Battle Tower (a 99-floor skyscraper in Chess Town),
already drawn and in the game. Eric, Dec 5: "we're going to add another shopkeeper who is on the other side where the clerk stands on
the other side of the first floor… he has his little shop there, and then it should say shop above it."

**Your starting file is the lobby itself**, copied: `scripts/boss-art/out/house-shop-tower-shop/house-shop-tower-shop.ts` (the
original is `scripts/boss-art/out/house-shop-tower/house-shop-tower.ts`, read only, with its maker's notes in `summary.md` beside it).
Read your file first, all of it. **Change nothing that's already drawn** (no existing piece, palette entry, export or place): you
only **add** two new pieces, place them, add three exports, and extend the review views. Keep every addition in its own clearly
marked section (`// ==== The shop (Dec 5)`) so it can be copied into the game's copy of the file as it is.

## What's there now (10 x 10 squares, 37 px a square; columns 0-9 west to east, rows 0-9 north to south; you come in at the south)
- Row 0, the back wall: the clerk's key-rack `backdrop` (columns 1-3), the `elevator` (4-5: the way up, it must stay clear and
  visible), a `wall-sconce` (6), the **"Best floors" board** `board-best` (7-8: must stay fully visible: its board is the wall's
  y 12-82 of 130, i.e. 48 to 118 px above row 0's foot).
- The clerk's `counter` (columns 1-3, row 3, 3 x 1, 111 x 38, its desk 30 px tall); **the clerk**, a penguin bellhop 57 px tall,
  stands behind it at square (2.5, 2.4), the game's own sprite (not drawn in the room).
- Rows 4-8 open floor: the way from the door (columns 4-5, row 9) up to the elevator (columns 4-5) and across to both sides.

## What you add: the seal's shop, the mirror of the clerk's counter, on the east side
The shopkeeper is **a harbor seal** in the clerk's gold pillbox cap and a gold bow tie (the game's own sprite, drawn by another
run: about 57 px tall like the clerk, his cap, face and bow tie in his top 26 px, facing west toward the clerk). He stands behind his
counter at square **(6.5, 2.4)**, on squares (6, 2) and (7, 2), as the clerk does at (2.5, 2.4) on (2, 2) and (3, 2).

1. **`shop-counter`** (3 x 1 squares, columns 6-8, row 3, facing south; **111 px wide, its body at most 30 px tall**, with its top
   seen a little from above as the clerk's is, and the town's soft ground shadow): a merchant's counter, the same family as the
   clerk's desk (slate, a gold top edge, a gold Deco band) but clearly a **shop**: a **glass display case** front in a slate and gold
   frame with a few tiny goods visible inside (little jars, a small wrapped box, a glint), and on its top a couple of goods: a small
   gold-banded wooden **crate**, a glass **jar** with a glint. Small and simple; nothing on the top taller than about 10 px over the
   counter's top at the west end (where the seal's face is: columns 6-7), the crate at the east end (column 8). **No coins, no
   gems or icons** (the shop's money and its items get their own icons later), and **no letters**.
2. **`shop-shelf`** (3 x 1 squares, columns 6-8, **row 1**, standing on the floor behind the seal, facing south): a free-standing
   shelf unit of slate and gold, two or three shelves of small simple goods (jars, boxes, a bottle or two, a glint here and there,
   in the room's palette with a few warm accents), and **on top of it the shop's sign**: a signboard in a gold frame with a **blank
   cream face** (like the "Best floors" board's header plate). **The game writes "SHOP" on that face** in crisp letters: **never draw
   letters**. Make the face big enough to read on a 360 px phone where a room pixel is about one screen pixel: **at least 44 x 16 px**
   (about 52 x 18 is good), centered over the shop.
   - **Height:** the whole piece (shelf and sign) **at most 80 px tall** from its foot, so it stays below the "Best floors" board
     (which starts 85 px above row 1's foot) and never covers it. The seal's head covers the shelf's lowest ~6 px; the sign sits above
     his cap with a clear gap.
   - Export where the sign's face is: `SHOP_TOWER_SHOP_SIGN = { x, y, w, h }` in `shop-shelf`'s pixels (as `SHOP_TOWER_BOARD_HEAD`).
3. **Place them** in the layout: `at("shop-shelf", 6, 1, true)` and `at("shop-counter", 6, 3, true)` (a section after the clerk's
   counter). Export the seal's squares and spot, as the clerk's:
   `SHOP_TOWER_SHOPKEEPER = [{ c: 6, r: 2 }, { c: 7, r: 2 }]`, `SHOP_TOWER_SHOPKEEPER_AT = [6.5, 2.4] as const`.
4. **A review view with people**, `review-room-people`: the room still (as `idle`) with **the clerk** standing at (2.5, 2.4) and,
   standing in for the seal (same size), **the clerk mirrored** at (6.5, 2.4), each drawn after the pieces of rows 0-2 and before
   the counters on row 3, so their heads show over the counters as they will in the game. For this view only you may import the
   clerk: `import { SIDEKICK_TOWER_CLERK } from "../sidekick-tower-clerk/sidekick-tower-clerk.ts";` (his idle's first frame; his
   foot (30, 65); a figure at square (c, r) stands with its foot at room pixel (c * 37 + 18, TOP + r * 37 + 18) as the still's
   pieces do). **His palette's keys clash with the room's** (`G`, `g`, `h`, `W`, `C`…): turn his frame into room keys by color
   (`frameKeys(ch, frame)` and his palette, or `renderFrame`), each of his colors under an unused key of a **review-only palette**
   (the room's `PALETTE` plus his colors) used only by `HOUSE_SHOP_TOWER_SHOP`; the game's pieces keep `PALETTE` as it is. Use it to check: both heads and bow ties show over their counters, the SHOP sign reads over the seal, the board and the
   elevator are clear, and the two sides balance.

Rename nothing else, but set the still's character to id **`house-shop-tower-shop`** (export `HOUSE_SHOP_TOWER_SHOP`, name "The
Battle Tower's lobby, with its shop"), since the render tool finds your drawing by that id. (Your starting file already has this.)

## The colors
The room's palette only (`PALETTE` in your file): slate, gold, cream, the warm lights. Add at most a handful of keys if a good needs
them (a glass tint, a jar's contents, a warm accent): add them at the end of `PALETTE` and say which.

## Looks
Render `review-shop-counter` and `review-shop-shelf` (each piece alone, blown up), then `idle` (the whole room at scale 1, one frame),
then `review-room-people` at scale 1 (one frame only: a picture over 3,000 px can't be taken). Check: the counter is low enough for the
seal's face and bow tie; the sign's face is blank, big and centered; the board and the elevator are fully clear; nothing blocks the
way from the door to the elevator and to both counters; the shop reads as a little shop at a glance, in the same style and scale as
the clerk's counter; the goods are few, small and calm.

Call done with notes: each new piece's size in pixels and squares, its foot, the sign face's box, the palette keys you added, and the
exports.

## How to write it
Read the file, then add the counter and render it; then the shelf and its sign; then the layout, exports and the review view. Use
`edit_drawing` for each addition (never rewrite the whole file). Keep each turn's writing under about 400 lines.
