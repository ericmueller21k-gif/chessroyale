# Layout fixes from the audit: phones and computers (Dec 2, 2026)

Eric, Dec 2: everything should fit at the known screen sizes. The director's brief took items 4, 7, 8, 11, 12, 14 and 15 of
`reports/layout-audit.md`. Each fix is at its cause, with one check at the size it failed.

- **4, the result screen on the small phone.** The boss-and-pawn row was 24 + 104 + 48 + 176 = 352 px in a 332 px column, and the page
  scrolled 6 px sideways. The row is now capped at its column, and your pawn's column gives up the empty room right of its art, so the pawn
  and its 16 px gap to the boss stay where they were. **Call:** the room above the XP box stays. A real game fills the XP box with its
  number and parts line, and the boss's 56 px over his head is already less than a two-line bubble needs. Only a test game's "No XP" leaves
  room there. Taking that room would cut real games' content.
- **7, the boss panel under the board on phones.** In the light theme the panel and its full-size sheet use the theme's surface, line and
  text colors. The scoreboard and chat inside keep their own colors. The computer's Moves panel is unchanged.
- **8, the crate opening.** The stage (430 × 540, scaled whole) was centered as a box, but what you watch (the strip, and the card about
  as high) sits 54 px above the box's middle. `OpenLayer` now puts that line (`STAGE_FOCUS`) on the layer's middle. The stage's top stays
  under the title and the box's foot stays inside the layer; only the light under the box may pass the window's foot. On a computer the
  strip's window spans the middle column, up to 7 tiles, with tiles at the stage's scale. Its width is set once, before the strip is built,
  so the stop always lands on the won tile. **Call:** the card keeps hanging from its fixed line, because the item flies into its picture
  and that target is measured before the card's words are known. On a computer, where the card is shorter for its width, its middle is up
  to about 50 px above the layer's.
- **11, the coin pop-up:** left alone. #1160 (claude/coin-shop-popup) rebuilds it and wasn't merged.
- **12, the shop on a computer.** There are five cards a row where their room is 540 px or more (the 1366 px laptop and the wide desktop),
  with the art, words, pill and ribbon a step smaller. Below that (a 1280 px window, about 484 px of room) there are four, as before.
  **Call:** Eric's Nov 8 inset (`--shop-side`) stays, so the cards shrink to fit rather than the column widening.
- **14, the name on home's short card.** Beside the pawn the name wraps, up to three lines, and shows whole from 360 px. The tag is
  centered in the room above "View profile". Sixteen M's, the widest possible name, end in "…" only under 360 px.
- **15, the 50 v 50 lobby on the small phone.** On phones under 800 px tall the seats are 4:3, and their dots and pawns stay round. The
  lobby fits 360 × 740 with the chat whole.
