# Town shop: the table's boards sharp from a distance

**Lane:** targeted (a shared room module, `ShopRoom.tsx`; CI runs every spec since it's a shared foundation).

## What changed
Eric, Dec 13: the six boards on the board keeper's table were fuzzy unless you stood next to them (zoomed in).

The cause: the shop's scene (Dec 12) draws its shoppers and display items smoothed when they're drawn smaller than their pixels
(`smoothDown`) and never turned smoothing back off. The table, the plinths, the low tables and the way out are drawn after the shoppers,
so they inherited it. That happened whenever a shopper was drawn below its own pixels: pixel ratio 1 with the room seen whole (9 of 42
pieces smoothed). Zoomed in, or at pixel ratio 2 in the whole view, it didn't happen, which is why it was sharp up close.

The fix, in the room's loop (so no scene can do it again): `drawUp` draws every piece nearest, and `drawFig` turns smoothing off after
each figure. The shoppers and items keep their own rule (smoothed only when drawn smaller than their pixels).

## Player-visible
The table's boards, the table, the plinths, the low tables and the door are crisp pixel art at any distance. No new text.

## Checks
- New: `e2e/board-colors.spec.ts`, the board keeper's test: `__shopStill().upsSmooth` (pieces drawn smoothed in the frame) is 0 in the
  room. Without the fix it reads 9 on desktop (pixel ratio 1). No guard test changed or removed.
- Typecheck green. Frame loop: two property sets per piece or figure; no `@perf` run (nothing drawn more or differently costly).

## Stills (branch `stills/shop-room-sharp`)
`before-after.png` (table, pixel ratio 1 and 2, the whole room and zoomed in), `phone-before-after.png` (390 x 844),
`sheet-key-sizes-after.png` and `sheet-key-sizes-before.png` (every key size).

Docs: decision `docs/decisions/2026-12-13-room-pieces-nearest.md`, `docs/areas/town-square.md` (3 lines), a lesson.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsuwN8CY1uAf2hVu72
