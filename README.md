# Scoresheets, part 2: the screens (Dec 17), stills

Branch `claude/scoresheets-screens`. Taken from the scenes (`?scene=<id>`, packages/app/src/scenes.ts) with `scripts/key-sizes.mjs`.

**`sheets/`**: every key size (three phones, a tablet both ways, three computer windows), light and dark, of:
- `forge-window`, `forge-window-greyed`: the walrus's Forge window, ready (a Gold Forge held) and greyed (nothing forgeable).
- `forge-sword-gold`: the sword's moment at its end, revealed Gold.
- `forge-pick`, `forge-replace`: the item picker (a Welcome ride and the commons greyed with why), and picking one to replace on a full item.
- `forge-anvil`: the sword coming down on the item (held at 800 ms).
- `forge-reveal`: the etching named ("Gold · Rooks taken with a knight").
- `scoresheet-card`, `scoresheet-card-four`: the item card's Scoresheet, 3/3 and 4/3.
- `scoresheet-end-open`: the end page's "Item scoresheets" popup with this game's +N.

**`frames/`**: the animations frame by frame at real speed (phone, the browser's own frames, every 6th for the sword and 3rd for the anvil):
the sword's moment (dull, the light building, the burst, Gold), and the anvil before and after the sparks' fix (a dot held over the item
before the strike).
