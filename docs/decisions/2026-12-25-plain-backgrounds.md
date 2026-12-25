# The shop's background colors are off everywhere (Dec 25, 2026)

Eric, of the trade window: "we don't want the colorful backgrounds anymore for consistency reason ... just like on a toggle for now".

- `SHOP_COLORS` in settings.ts (it was `SHOP_TAB_COLORS`, the four tabs alone) now also covers a crate's own page, the welcome crate, the Welcome Chest, the boss pick
  and the trade window. `true` brings them all back.
- A crate's own card keeps its glow in the crate's color: that's the crate's picture, not the page's background.
- Finishes [2026-12-22-shop-tabs-plain.md](2026-12-22-shop-tabs-plain.md), which left those pages colored.
