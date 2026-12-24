## The bonus end card fits every screen

**Lane: light** (CSS and one line of words). Branch `claude/bonus-end-card`, after #1743. The layout watch's three findings on it. Decision: added to `docs/decisions/2026-12-23-bonus-crate-opens.md`.

### What players see
- The end card with both items is whole on an upright tablet. A shiny item with an etching and the longest description ran 14 px past the page's foot. The card's gaps and padding are a little smaller, and at least 28 px is now left at the 12 sizes measured (15 px with the Claus Crate's "Not tradeable" line too).
- A held bonus crate's page says "This crate gives no bonus item." (was "A bonus crate gives no bonus item."), on one row at 360 and 320 wide, in a box as tall as the row under it.
- On crate cards, the two rows of a long name no longer touch. A name of one row is as tall as before.

### Checks
- New, in `crate-banner.spec.ts`: the end card ends at least 8 px above the page's foot at 768 x 1024. It fails on the old styles (-13.6 px).
- Changed: "a bonus crate held from before…" runs at 320 x 568 (was the phone project's size), so a second row fails it.
- Scene `bonus-opening`'s etched item is now shiny, so the scene shows the tallest card.
- `crate-banner` passed on phone and computer (18); the touched unit tests and typecheck passed.
- Stills: branch `stills/bonus-crate-opens` (`end-card-768x1024.png`, `bonus-card-320x568.png`, `held-crate-320x568.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRukX8vxoUwk25BKmpn
