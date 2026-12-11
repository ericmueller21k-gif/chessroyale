## What changed

- The gambling warning's ring now renders in the shop's top bar (`Shop.tsx`), at the right end of the coins pill, whenever the Crates tab is open. That covers the tab and every crate's page.
- Removed from `Crates.tsx`: the portal and its `head` state and ref, and the ring on the crate page. The boss-pick and welcome pages never drew one.
- `styles.css` unchanged. The `.shop-head > .gamble-ring` rule was already there.

## What players see

The red "!" ring sits inside the coins pill at its right end on the Crates tab and on every crate page, at all key sizes. Nothing else moves.

## Checks

- Changed: `e2e/crate-banner.spec.ts`, the ring test's position check. Old: a crate's page measured against the page's corner. New: the coins pill on both the tab and every crate page.
- No other check changed or removed.
- `npm run typecheck`: passes.
- `e2e/crate-banner.spec.ts` and `e2e/shop.spec.ts` (`-g "gambling|backgrounds"`), phone and desktop: 4 passed.
- Still: `stills/ring.png` (key sizes, `/shop?crates`). The ring is in the pill at all eight sizes.

🤖 Generated with [Claude Code](https://claude.com/code)
