# Layout sweep: every screen at the six sizes, and one board-sizing rule (Dec 2, 2026)

Eric, Dec 2: "take screenshots at all the different screen sizes and look and notice if there's anything off with any of the board
sizing ... it's not a hard rule for everything that it's about fitting everything to the size of the page ... the main menu [centered,
white around it, fine]. But for the majority of things we do want to set things to fit the size when it makes sense ... if you're not
sure, let me know." This sweep follows the audit (`reports/layout-audit.md`, #1170) and its fixes (#1172), on top of #1167 (the results
board) and #1168 (the God King's cut-in no longer shifts the page).

## The tool: every screen, one command

`E2E_PREBUILT=1 npm run stills:layout -- <out>` (after one `TOWN_DOUBLED=1 npm run build`; here also `PW_CHROME=/opt/pw-browsers/chromium`).
It now covers **45 screens at the six sizes** (270 stills, 102 cases) in **about 13 minutes** on 3 workers. The audit's 22 screens took
17 minutes: the spec file ran on one worker whatever `--workers` said, so it now runs its cases side by side
(`test.describe.configure({ mode: "parallel" })`), retries a case once, and gives each case 150 s.

New screens: ranked 1 v 1 (the queue, a game, both results), the 50 v 50's end screen, Squads (the party sheet, watching another board,
its end screen), the boss result's move-by-move review, the Battle Tower (its town card, its room, the clerk's card, a floor's match,
its result), a town home's card and room (Babur's Circus), the Colosseum, the locker, quests, friends, another player's profile (a mock,
as a player sees it), the sign-in screen and a legal page (the terms). The stills, their JSON and one sheet per screen (all six sizes
side by side) are on branch `stills/layout-sweep` under `layout/` (`layout/sheets/<screen>.png`; `layout/rows/g1..g6.png` put four
screens to an image).

Not covered, and why: a 1 v 1 watched from a town table (three signed-in players walking to a table: its own spec,
`town-ranked.spec.ts`, already checks it), the 50 v 50's "watching after the cut" (about 3 minutes a size), and the Hidden Boss's
rooms (an admin-only climb). Squads' "watching another board" stands in for watching.

## What each screen is, and what's off

*Fills*: a board or real content, so it should use the space. *Centered*: little to show, so centered with room around it is fine
(Eric's main-menu example). Sizes: S 360 × 740, P 390 × 844, L 430 × 932, T tablet 1024 × 1366, laptop 1366 × 768, wide 2048 × 1152.
Board numbers are its width and its share of the window's short side.

| Screen | Kind | What the sweep measured | Off? |
| --- | --- | --- | --- |
| home | centered on a computer, fills on a phone | fits every size | Eric: fine as is (computer) |
| town, town card, town room, tower card, tower room | fills (the town's canvas) | fits every size | no |
| tower clerk | a card centered over the room | fits | no |
| boss battle (start, power, God King menu and cut-in) | fills | phones 91 to 93%; laptop 83%, wide 88% of the height; no shift in the cut-in now (#1168) | tablet: the tablet helper |
| tower game | fills | phones 91 to 93%; laptop 616 (80%), wide 1000 (86%): 28 px under a boss battle for the tower's taller bar (Eric, Nov 21) | no |
| results, tower result, review | fills | phones: the review board 91% of the width, under the fold by design; laptop 568 (73%), wide 952 (82%) | fixed: the board read `100vh` (F2) |
| 50 v 50 match, Squads votes, game, watching | fills | phones 91 to 93%; laptop 584 (76%, width-bound by the scoreboard and the column), wide 1056 (91%) | no |
| 1 v 1 game | fills | phones 91 to 93%; laptop 656 (85%), wide 1040 (90%) | no |
| 1 v 1 results | fills (the board stays, the result beside it on a computer) | phones: the result, the chat, then the game's review; the page scrolls 437 to 559 px | Eric (Q4): the review before the chat; done |
| 1 v 1 queue | centered | fits | no |
| 50 v 50 end, Squads end (resigned) | centered | both centered as one block (the 50 v 50's is taller, so it reaches nearer the top) | Eric (Q2): both in the middle; already so |
| 50 v 50 lobby | fills (the seats) | fits every size (the audit's 57 px scroll on S is fixed) | no |
| Squads party sheet, quests, coins pop-up | a sheet or dialog over home | fits | no |
| Colosseum | fills (the 3D arena) with a small flat board | phones 216 to 275 px (60 to 63% of the width), a "Coming soon" chat under it | Eric (Q1): keep as is |
| sign-in | fills (a demo game and the sign-in box) | phones: the box is under the demo; the page scrolls 846 to 1029 px | Eric (Q3): the box first; done |
| locker | fills (a column) | S: the six slot tabs wrapped, "Ride" alone on a second row | fixed (F3) |
| shop, crates, crate page, settings, Handbook, terms, profiles, ladder, friends | content pages (a column; scrolling is their content) | wide: a column in the middle | Eric: fine as is |
| crate opening and reveal | fills | the page behind scrolls 62 to 121 px; two `.color-odds` boxes below the fold on L | the audit's #8 (open) |

The review list (a 50 v 50's "Your game, move by move" / "Why you went out") isn't in the stills (it needs a played-out match); its
board was the one fixed px cap left (F1).

## The fixes in this PR, each with its check at the size it failed

- **F1. The review list's move board filled a third of its list.** `.bm-board-wrap` was `min(260px, 72vw)`: 260 px in the 608 px list on a
  computer, and 260 of 358 on a phone. Now `min(100%, var(--app-h) - 150px)`: the list's width, and never taller than the window leaves
  room for its row and caption. Check: `e2e/solo.spec.ts`, "strong play is never cut …", on the phone: the open move's board as wide
  as the list (or the window's height), above the old 260, with 150 px left in the window.
- **F2. The results review board read the window's height, not the app's.** `.breakdown.inline` was `min(100%, 100vh - 200px)`; every
  other board reads `--app-h`, which leaves room for a bar over the page (the queue's, a maintenance banner). With the queue's 48 px bar the
  caption went out of the window and the page scrolled. Check: `e2e/boss-review.spec.ts`, "a boss battle alone: one board stepped …", at
  1920 × 1080 with a 48 px bar: the board shrinks, no scroll, the caption in the window. It failed on the old CSS (the board stayed 880 px).
- **F3. The locker's slot tabs wrapped at 360 px.** Six tabs with 10 px side padding were wider than the row, so "Ride" went alone onto a
  second row. The tabs share the row equally, so their side padding only counts toward their least width: 4 px keeps them on one row and
  changes nothing where they already fit. Check: `e2e/shop.spec.ts`, "the shop has no "Shop" title …": the six tabs' tops equal at 360 × 740.

## Every place a board's size is set

| Board | Where | From the space, or a fixed number? |
| --- | --- | --- |
| Every game screen on a computer (boss battle, tower floor, 50 v 50, its vote, reveal, final, 1 v 1, Squads, Spectate) | `board-size.css` | **The space:** the app's height less the screen's room (`--bd-room`: boss 123, tower 151, crowd and Squads frames 92, 1 v 1 170 or 108, Squads 230 or 250, others 170), never wider than its column (`--side-w`, `--cf-bw`) |
| Game screens on a phone | `styles.css` (`.board-area .board-wrap` and seven variants) | **The space:** `min(100%, --app-h − room)` with the room written per screen: 330 (base), 255 (the scoreboard folded), 318 (Squads), 392 (its relay), 338 (the relay on a short phone), 215 (a touch screen 900 px and up) |
| The results review (boss, tower, 1 v 1 inline) | `styles.css` `.breakdown.inline` | **The space:** its column's width; on a computer, the app's height less 200 (234 with the brilliant line). Was `100vh` (F2) |
| The review list's move board | `styles.css` `.bm-board-wrap` | **The space** now; was 260 px at most (F1) |
| The home's live window (a computer, 1280 px and up) | `styles.css` `.fd-livewin-sq` | **The space:** `min(100cqw, 100cqh)` of its box, hidden under 110 px |
| Squads' tiny boards | `board-size.css` `--tb` | the column beside the board, split in 4 or 6 |
| The Colosseum's flat board | `colosseum.css` `.col-boardrow` | **A share:** 31% of the height on a phone (`31vh`), 30% of the width (280 to 420 px) on a computer, beside the 3D arena |
| The Last Stand card's mini board | `styles.css` `.ls-card .mini` | **Fixed:** 220 px at most (a preview in a card) |
| Mini boards in grids (results' best and worst move, stage breaks, Spectate) | `MiniBoard` in a grid | their grid cell |
| Auto chess | `.ac-root` (its own frame) | its own rules, not part of this |

### The rule (proposed)

**A board's side is the smaller of its column's width and the app's height (`--app-h`) less the room its screen needs above and below
it.** No px cap on a board, and never `100vh` (a bar over the page takes its share). Each screen states its room once, as `--bd-room`.
Previews are the exception and say so: a mini board in a card or a grid, the tiny boards, and the Colosseum's flat board beside its 3D
view.

It already holds on a computer (`board-size.css`, Oct 29) and, after F1 and F2, for every review board. **Where it should live:**
`board-size.css`, for phones too. Today the phone rules are the same formula written eight times in `styles.css`, each with its own
number. A bigger change, not done here: move them into `board-size.css` as `--bd-room` per screen, with one `.board-wrap` rule for
both. It touches every game screen on a phone, so it wants the targeted lane with each mode's spec and frame-by-frame stills, and
the tablet helper's branch (`claude/tablet-portrait`) lands first.

## Questions for Eric (one sheet each, all six sizes: `layout/sheets/<screen>.png` on `stills/layout-sweep`)

- **Q1. Colosseum (`colosseum.png`):** on a phone the flat board gets 31% of the height (248 px on a 390 px phone) and the "Coming soon"
  chat takes the rest. Should the flat board take the chat's room until chat is in, or stay small beside the 3D arena?
- **Q2. End screens with little to show (`crowd-end.png`, `squads-end.png`):** the 50 v 50's "You resigned" starts at the top of the
  screen, Squads' is in the middle. Should both sit in the middle, or both at the top?
- **Q3. Sign-in on a phone (`signin.png`):** the demo game fills the first screen and the sign-in box is below it (the page scrolls about 860 px). Keep the demo
  first, or put the sign-in box first?
- **Q4. The 1 v 1's result on a phone (`duel-result-win.png`):** the result, then the chat, then the game's review at the bottom
  (the page scrolls 437 to 559 px). Keep that order, or the review before the chat?

## Eric's answers (Dec 2, 21:00) and what came of them

- **Q1, the Colosseum on a phone:** keep it as is. No change.
- **Q2, end screens with little to show:** both in the middle, like the main menu. They already are: every end page centers its stack as
  one block (`.screen.es-screen`, `justify-content: safe center`). The 50 v 50's stack is taller (its XP, coins and quests), so it reaches
  nearer the top; the room above and under it is within a few px at 390 × 844. No change; `e2e/resign.spec.ts`'s `endPage` already checks
  both centered (to 30 px) on a phone and a laptop.
- **Q3, sign-in on a phone:** the sign-in box first. On a phone and an upright tablet (`max-width: 899px`, which `media.ts` extends to an
  upright touch screen) the title, then the sign-in box and the guest button, then the reel, then the questions (CSS `order`; the panes are
  `display: contents` there). A computer and a tablet on its side keep the two panes. Check: `e2e/landing.spec.ts`, "demo loop": the reel
  under the guest button.
- **Q4, the 1 v 1's result on a phone:** the review before the chat: the result, the move by move, then the chat (`Duel.tsx`, the
  phone's branch, which an upright tablet takes too). A computer keeps its right column. Check: `e2e/ranked-1v1.spec.ts`, "resigning,
  then a flag": the chat under the review.

## The upright tablet, every screen again (Dec 2, after the tablet fix, `claude/tablet-portrait`, merged here)

All 45 screens re-shot at 1024 × 1366 (`tablet/` on `stills/layout-sweep`). Every game screen's board is 972 to 996 px, the window's width
less the gutters; the boss, tower and results reviews fill the room under the result; the little-to-show pages (both end screens, the 1 v 1
queue) are centered; content pages (shop, crates, settings, the Handbook, profiles) are a column that scrolls, as Eric left them. One was
still wrong:
- **The 1 v 1's result:** its review board was 352 px over an empty band of about 90 px above the chat. The review took the upright tablet's
  boss rule (the board from the room left), but that rule keeps room for the boss review's lines ("Est. rating", three lines of text under
  the board) that the 1 v 1's review doesn't have. Its own room now (title and stepper): a 436 px board reaching the chat, no scroll. Check:
  the same 1 v 1 test, the end page at 1024 × 1366: the board over 400 px, within 24 px of the chat, nothing scrolls.
- Sign-in on the upright tablet takes Q3's order too: the box first, at the window's width, the reel (480 px at most) under it.

## Wide computers: the 1 v 1's panel scaled to the board (Dec 2)

Eric, on the 1 v 1's result at 2048 × 1152: "size up everything to fit the height of the board ... literally just scaling it ... then it
would match the laptop as far as how everything sits." The board filled the height (1040 px) but the panel beside it was the laptop's 340 px
column at its laptop size, a 767 px stack in the middle of a 1040 px band. Now, on a window taller than 768 px, the panel (in play and on the
end page) is the laptop's at 1366 × 768, scaled by the board's height over the laptop's (`--dv-z`: 1040 / 660, so 1.58 at 2048 × 1152,
1.29 at 1920 × 960, at most 1.6): its column 340 px times that, its content zoomed (`.dv-box`), the end page's sizes the laptop's 0.92. The
column takes only the room the board leaves, so the board keeps its size and the gaps either side of it stay equal (the block re-centers: the
board starts at 344 px instead of 443 at 2048 × 1152, in play and on the end page alike). A laptop (768 px and shorter), a phone and a tablet
are unchanged. Check: `e2e/ranked-1v1.spec.ts`, "real screens", now with a wide 2048 × 1152 window: the column's head within 6% of the
board's height from its top and the chat's foot within 6% from its foot, on every window (the head was 132 px down at 2048 × 1152). Before
and after: `wide/` on `stills/layout-sweep`.

The other computer screens with a board and a side column already span the board: the 50 v 50's and Squads' columns run to the board's foot,
the boss battle's and tower's Moves panel stops over the God King by design, and the boss result has scaled with the window's height since
Nov 28. Not changed.

## The upright tablet's pages, scaled up (Dec 2, Eric via the director)

Eric, on the tablet stills: the phone's pages on a tablet should be "the same as mobile", just bigger: a card "roughly 75%" of the width,
"fill up a good chunk of the screen starting at the center ... not edge to edge; some padding is OK", and a short page using most of the
height. One rule for all of them (`styles.css`, the upright tablet's block): a zoom, `--tz`, that makes the phone's widest column (560 px)
78% of the window, or less where the window's height (as a 1000 px phone) is the limit: 1.37 at 1024 × 1366 (the column 75%), 1.02 at
768 × 1024. Zoomed: the front door's column (home, the shop, crates, the locker, profiles, the ladder, friends, quests, settings, the
Handbook, the legal pages, and their pop-ups), sign-in, and an end screen with no board (the 50 v 50's and Squads' "You resigned", whose stack
is 520 px there, so about 70% of the window). Inside a zoom the browser multiplies `vw` and `dvh` too, so the column's width and the app's
height are divided back by it. Screens with a board at the window's width (every game, the results with their review) are not zoomed.
- The height bound is 1000 px, not 900: the 50 v 50's lobby, laid out on a 560 × 955 "phone", ran 56 px past the window.
- Content pages scroll further (they're bigger), as on a phone: the shop scrolls 99 px (a phone's 182 to 374).
- Squads' "You resigned" is short: about 70% of the width, a sixth of the height, centered. Nothing in it to fill more.
- **The crate opening** (the audit's item 8): an upright tablet took the phone's scale 1, a 430 px strip in a 1024 px blue room. Its stage
  is scaled up whole to the window as a computer's is (`OpenLayer`, up to 1.8): the strip about 72% of the width, the reveal's card about
  71%. Its title stays the phone's size.
- Check: `e2e/landing.spec.ts`, "demo loop", at 1024 × 1366: the sign-in column 70 to 80% of the width, centered, nothing sideways.
- Stills: every screen at 1024 × 1366, `tablet/` on `stills/layout-sweep`.

## Not mine, seen in passing

- **Upright tablets:** the boss battle (a 464 px board, the boss cut off at the left), the Colosseum's overlay squeezed into a corner,
  the results' 992 px board under a phone column. The tablet helper (`claude/tablet-portrait`) has them.
- **Speech bubbles:** the God King's bubble on his crown at the laptop size, and the result screen's boss line on his figure. The bubbles
  helper has them.
- **Still open from the audit:** the crate opening's strip and the page behind it scrolling (#8), and the coins pop-up's page scrolling
  under it (#11, queued after #1160).
