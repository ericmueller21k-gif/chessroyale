## Layout sweep: every screen at the six sizes, and one board-sizing rule

Follows the layout audit (#1170) and its fixes (#1172); this branch is built on `claude/layout-fixes`, so merge those first. Lane:
**targeted** (CSS and a stills tool, three focused checks). Report: `reports/layout-sweep.md`. Decision note:
`docs/decisions/2026-12-02-layout-sweep.md`. Area pages: board, bosses, shop.

### What changed
- **The stills tool covers every screen** (`npm run stills:layout`): 45 screens at the six sizes, about 13 minutes on 3 workers (the
  audit's 22 took 17: the file ran on one worker). New: ranked 1 v 1 (queue, game, both results), the 50 v 50's and Squads' end screens,
  Squads' party sheet and watching another board, the review, the Battle Tower (card, room, clerk, a floor, its result), a town home's card
  and room, the Colosseum, the locker, quests, friends, another player's profile, sign-in and a legal page. Stills: `stills/layout-sweep`.
- **One board-sizing rule**, written in the report and `docs/areas/board.md`: a board's side is the smaller of its column's width and the
  app's height less its screen's room; no px cap on a board, never `100vh`; previews are the exception.

### What players see
- A 50 v 50's "Your game, move by move" list: an opened move's board fills the list (it was 260 px at most: a third of the list on a
  computer, two thirds on a phone).
- The results review on a computer: with the queue's bar over the page, the board leaves it room (the page scrolled and the caption went
  out of the window).
- The locker on a 360 px phone: the six slot tabs stay on one row ("Ride" wrapped alone onto a second row).

### Checks changed (old → new)
- `e2e/solo.spec.ts`, "strong play is never cut …": added at its end: the move-by-move list's board as wide as the list or the window's
  height allows, over 300 px, with 150 px left in the window (phone).
- `e2e/boss-review.spec.ts`, "a boss battle alone: one board stepped …": added at 1920 × 1080: with a 48 px bar (`--qbar-h`) the board
  shrinks, no scroll, the caption in the window. It fails on the old CSS.
- `e2e/shop.spec.ts`, "the shop has no "Shop" title …": added: the locker's six tabs on one row at 360 × 740.
- No check removed. Eric's guard tests are untouched.

### For Eric (four questions, one sheet each)
The Colosseum's flat board on a phone; whether a short end screen sits in the middle or at the top; the sign-in box under the demo on
a phone; the 1 v 1 result's order on a phone. Details and sheets in the report.

Run locally, all passing: the three tests above, and the whole stills run (102 cases).
