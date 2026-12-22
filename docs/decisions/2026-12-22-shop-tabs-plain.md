# The shop's four tabs lose their background colors (Dec 22, 2026)

Eric: "turn off the colors on the background for 4 screens that have them in the shop/locker area I may reenable them later".

- **`SHOP_TAB_COLORS` in settings.ts is `false`.** The Shop, Crates, Champions and Locker tabs sit on the page's own color, light and dark. `true` brings
  all four fades back as they were.
- **My call:** a crate's own page, the welcome crate and the trade page keep their backgrounds. He named four screens, and those are the tabs.
- Replaces, while it's off, [2026-12-13-shop-locker-backgrounds.md](2026-12-13-shop-locker-backgrounds.md).
