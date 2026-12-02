## Layout fixes from the audit: phones and computers (items 4, 7, 8, 12, 14, 15)

Follows the layout audit (#1170, `reports/layout-audit.md`). The branch is built on `claude/layout-audit`, so `npm run stills:layout`
works on it. Lane: **targeted**. Most of it is CSS, but the crate opening's placement is a small logic change in `OpenLayer`. The
decision note is `docs/decisions/2026-12-02-layout-fixes.md`, and the area pages are updated (shop, hub, bosses).

### What changed, per item
- **4, the result screen on the 360 px phone:** it no longer scrolls 6 px sideways. The boss-and-pawn row was 352 px in a 332 px column.
  It's now capped at the column, and your pawn's column gives up its empty right side, so nothing visible moves. The room above the XP box
  stays (the decision note says why), and the computer layout is untouched.
- **7, the boss panel under the board on phones, light theme:** it's white on the theme's surface, with dark words, instead of a black box.
  Dark theme and computers are unchanged.
- **8, the crate opening:** the strip's middle is on the screen's middle at every size: phones about 30 px lower than before, computers
  about 45 px lower. On a computer the strip spans the middle column (up to 7 tiles). The reveal card stays within 30 px of the middle on a
  phone and 60 px on a computer (it hangs from the line the item flies into).
- **11, the coin pop-up:** not done. #1160 rebuilds it and isn't merged.
- **12, the shop on a computer:** five cards a row where there's room (the 1366 laptop: the page no longer scrolls, with the Crate Key
  beside the crates), each a step smaller. A 1280 px window keeps four.
- **14, home's name on the 360 px phone:** the name wraps and shows whole, centered above "View profile" ("Layout St…" before).
- **15, the 50 v 50 lobby on the 360 × 740 phone:** it no longer scrolls (57 px before). On phones under 800 px tall the seats are a little
  shorter than wide.

### Checks changed (old → new)
- `e2e/shop.spec.ts`, the Shop tab's page: "cards a row: 4 on a computer" → 4 at 1280 × 800 and **5 at 1366 × 768**, plus at 1366 × 768
  every card's pill, ribbon, art and name inside it, the ribbon clear of the clock's icon, and the row in the window. Test title "…4 on a
  computer" → "…4 or 5 on a computer".
- `e2e/home-layout.spec.ts`, the 16-character name: "the name ellipsizes in its card" at 320, 360 and 390 → **the name whole in its
  card from 360 px** (at 320, sixteen M's end in "…" on the third line), inside the card, and clear of "View profile"'s words. Title changed
  to match. This doesn't guard a rule in `docs/rules/eric.md`.
- Added: `e2e/boss-result.spec.ts` (the win, on the phone project): at 360 × 740 the row is in its column, nothing scrolls sideways, and
  Smudgy is still 16 px from your pawn.
- Added: `e2e/board-layout.spec.ts` (the phone panel, Boss alone): the light panel's background `rgb(255,255,255)` and words
  `rgb(29,31,36)`.
- Added: `e2e/crate-banner.spec.ts` (the layer test): the strip's middle within 3 px of the layer's, and the card's within 30 px (phone) or
  60 px (computer).
- Added: `e2e/front-door.spec.ts` (the queue, phone): at 360 × 740 no scroll, the chat's foot on screen, and a seat's pawn square.
- No check removed. Eric's guard tests are untouched.

Run locally, all passing: the six tests above, plus home-layout's "home fits the screen with no scrolling" and "View profile never covers
your name", on both projects. Typecheck is clean. Stills: branch `stills/layout-fixes`, `layout-fixes/sheets/` (one sheet per touched
screen, five sizes).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtVHKmCir2SvH3Lp4V
