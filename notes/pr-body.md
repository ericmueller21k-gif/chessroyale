## An upright tablet works like the phone (audit items 2, 3, 9)

Eric, Dec 2: "why wouldn't we just make this be like the function the same as mobile?" A tablet held upright now gets the phone's stacked
layout at its full width. Phones, computers and a tablet on its side are unchanged. Lane: **targeted** (a layout rule across many screens).
Built on `claude/layout-fixes`. Decision: `docs/decisions/2026-12-02-tablet-portrait.md`; area pages: board, hub.

### The rule
- A touch screen that is taller than wide (`pointer: coarse`, `orientation: portrait`) is never a computer, at any width.
  `packages/app/src/media.ts` holds it in one place. `vite.config.ts` runs it over every stylesheet's `@media` as it builds, and
  `useMedia` and the direct `matchMedia` calls of a width run it too. The source keeps its plain widths, and a new rule gets it free.
- From 700 px wide, an upright touch screen's column (`--col`) is the window's width, so a game's board spans it.

### What players see on an upright tablet (1024 × 1366; stills: branch `stills/tablet-portrait`, `before-after/` and `sheets/`)
- **Boss battles, the God King's menu and cut-in, 50 v 50, Squads' votes:** the board is 996 px wide (97% of the width; it was 464 px, 45%),
  with the dock, the God King and your pawn under it. Nothing is cut off, and nothing scrolls.
- **Squads' game:** the board is 972 px, with the tiny boards over it at the phone's largest size and the clocks and turn order under it.
- **Results (win and loss):** one column from the window's top. The review board is as big as the room under the result lets it be: the
  width less the gutters, or the height left to the window's bottom with its lines, whichever is smaller (508 px with Ginger, 492 with the
  Dragon). The end page's gaps are 8 and 4 px there instead of 12 and 6. Nothing scrolls (it scrolled 491 px). Phones and computers keep
  their result screens.
- **Home, the shop, the profile, the crowd lobby and the other pages:** the phone's pages in their 560 px column in the middle, with no side
  menu or chat column. Pages scroll only where their content is long, as on a phone.
- **A 768 × 1024 upright tablet** (already the phone's layout): the board grows from 532 to 694 px. The strip under it is then too short to
  stack the God King over your pawn, so they stand side by side.

### Nothing else moved
The rules the built CSS matches at 360, 390 and 430 px phones, the 1366 × 768 laptop, 1280 × 800, the 2048 × 1152 wide desktop, a sideways
tablet (1366 × 1024) and a 960 × 1080 mouse window are the same as before, rule for rule. The phone and laptop stills measure the same as
the audit's, apart from content merged since then (the Handbook's length, the shop's fifth card from the layout fixes).

### Checks changed (old → new)
- `e2e/boss-dock.spec.ts`, "the row is exactly the board's width…": the 768 × 1024 size (a touch screen in the phone project) expected the God
  King **stacked** over your pawn → **side by side** (its board is now 694 px wide, so the strip is too short to stack).
- Added to the same test: a **tablet 1024 × 1366** size (`VIEWPORTS.tablet`): the row's checks, the God King stacked, the board at least 90%
  of the window's width, and the dock reaching the bottom fifth of the window, inside it.
- Added: `packages/app/test/media.test.ts`, the rule's rewrites.
- Added to `e2e/boss-result.spec.ts`, "a boss battle won" (phone project): the screen turned to 1024 × 1366, nothing scrolls, the board
  fills the width or the height (the text under it ends at the screen's padding), and it is bigger than 450 px.
- `e2e/areas.json`: `packages/app/src/media.ts` is a shared foundation (`full`), since it touches every screen. With `vite.config.ts`
  changed, the PR runs the whole suite anyway.
- No check in `docs/rules/eric.md` is changed or removed.

### Ran here
`npm run typecheck`, the new unit test and `ci-select.test.ts`, `e2e/boss-dock.spec.ts`'s row test (phone project, all nine sizes) and `e2e/boss-result.spec.ts`'s "a boss battle won" all
pass. The layout stills were shot at the tablet, the phone and the laptop.
