## Layout sweep: every screen at the six sizes, and one board-sizing rule

Follows the layout audit (#1170) and its fixes (#1172); main and the upright-tablet fix (`claude/tablet-portrait`, #1174) are merged in,
so #1174 lands with it. Lane: **targeted** (CSS, a markup move and a stills tool, focused checks); Eric's answers on top: light. Report: `reports/layout-sweep.md`. Decision note:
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
- Sign-in on a phone and an upright tablet: the sign-in box first, under the title, then the guest button, then the demo reel and the
  questions (Eric's Q3). A computer and a tablet on its side are unchanged.
- The 1 v 1's result on a phone and an upright tablet: the result, the move by move, then the chat (the chat came before the review;
  Eric's Q4). A computer is unchanged.
- The 1 v 1's result on an upright tablet: the review's board fills the room down to the chat (436 px at 1024 × 1366; it was 352 px
  over an empty band).
- The 1 v 1 on a computer window taller than 768 px (a 1080p desktop, a 2048 × 1152 screen): the panel beside the board, in play and on the
  end page, is the laptop's scaled up to span the board's height (Eric: "size up everything to fit the height of the board"). The board
  keeps its size; the block re-centers. Laptops (768 px and shorter), phones and tablets are unchanged. Before and after: `wide/`.
- `npm run stills:layout -- <out> -g <case>` runs just those cases (the `-g` was dropped).
- On an upright tablet the phone's pages are the phone's layout zoomed up to about 75% of the width (Eric: "the same as mobile", just
  bigger, not edge to edge): home, the shop, crates, the locker, profiles, the ladder, friends, quests, settings, the Handbook, the legal
  pages and their pop-ups, sign-in, and the 50 v 50's and Squads' "You resigned" (their card about 70%). Game screens and results with a
  board are unchanged. Phones and computers are unchanged.
- The crate opening on an upright tablet: the strip and the reveal's card scaled up to about 72% of the width (they were the phone's 430 px
  in the middle of the blue room).

### Checks changed (old → new)
- `e2e/solo.spec.ts`, "strong play is never cut …": added at its end: the move-by-move list's board as wide as the list or the window's
  height allows, over 300 px, with 150 px left in the window (phone).
- `e2e/boss-review.spec.ts`, "a boss battle alone: one board stepped …": added at 1920 × 1080: with a 48 px bar (`--qbar-h`) the board
  shrinks, no scroll, the caption in the window. It fails on the old CSS.
- `e2e/shop.spec.ts`, "the shop has no "Shop" title …": added: the locker's six tabs on one row at 360 × 740.
- `e2e/landing.spec.ts`, "landing: demo loop …": added: the reel under the guest button (the sign-in box first).
- `e2e/ranked-1v1.spec.ts`, "resigning, then a flag …": added: the chat under the review on the phone; then the end page at 1024 × 1366
  (an upright tablet): no scroll, the review's board over 400 px and within 24 px of the chat. It fails on the old CSS (352 px).
- `e2e/ranked-1v1.spec.ts`, "real screens …": a fifth window, wide 2048 × 1152, and on every window: the end column's head within 6% of
  the board's height from the board's top, the chat's foot within 6% from its foot. It fails on the old CSS at 2048 × 1152 (132 px down).
- `e2e/helpers.ts` `endGaps`: the one gap read at the zoom the stack is drawn at, its parents' included (`currentCSSZoom`); was its own
  zoom only. Same result wherever nothing above it is zoomed (resign and boss-result specs pass unchanged).
- `e2e/landing.spec.ts`, "landing: demo loop …": added at 1024 × 1366: the sign-in column 70 to 80% of the width, centered, nothing
  sideways (the zoom every page and short end screen takes).
- Q2 (both short end screens in the middle): no change; `e2e/resign.spec.ts`'s `endPage` already checks both centered.
- No check removed. Eric's guard tests are untouched.

### Eric's answers (Dec 2)
Q1 the Colosseum: as is. Q2: both short end screens in the middle (already so). Q3: the sign-in box first. Q4: the review before the chat.
The report's "Eric's answers" and "The upright tablet, every screen again" say what came of each; every screen at the tablet size is on
`stills/layout-sweep` under `tablet/`, and every size's sheets under `layout/sheets/`.

Run locally, all passing: the checks above (landing, the 1 v 1 resign test, both resign end-page tests, phone; real screens, resign and boss-result, desktop), and the whole stills run.
