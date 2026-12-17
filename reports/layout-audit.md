# Layout audit at the known screen sizes (Dec 2, 2026)

Eric, Dec 2: "we should be able to just fit everything within 4 to 5 different known like ratios … cause now I have to go to mobile and
see how this looks." This audit looks at every main screen at the known sizes and lists what doesn't fit, overlaps, shifts or wastes
room. Nothing is fixed here; the director hands the fixes out.

- **The sizes** are in one place, `e2e/viewports.ts`: small phone 360 × 740, phone 390 × 844, big phone 430 × 932, laptop 1366 × 768 and
  wide desktop 2048 × 1152, plus a tablet at 1024 × 1366. Phones are portrait only (the director's correction to the brief, after Eric's
  Nov 11 rule), so there's no phone on its side.
- **The tool:** `npm run stills:layout -- <out>` (`scripts/screen-stills/layout.spec.ts`, then `layout-sheet.mjs`). It plays each screen
  for real on the local server and saves `<screen>--<size>.png` with a `.json` beside it. The JSON holds how far the page scrolls, what is
  cut off at the window's edges, the board's box against the window, speech bubbles over the board or a figure, and, for the two moments,
  what moved between the calm screen and the moment. Then it makes one sheet per screen with every size side by side
  (`sheets/<screen>.png`, each still at the same scale) and `summary.json`. `-g <screen>` runs some screens; `STILLS_SIZES=` some sizes.
  It needs the built app (`E2E_PREBUILT=1` after one `TOWN_DOUBLED=1 npm run build`), and here `PW_CHROME=/opt/pw-browsers/chromium`.
  The whole run takes about 17 minutes on 3 workers.
- **The stills from this run** (main at `73cda601`) are on branch `stills/layout-audit`, under `layout/` (its sheets in `layout/sheets/`).
  There are 22 screens at 6 sizes, 132 stills.

## The top 15, worst first

| # | What's wrong | Where (still) | Likely fix |
| - | --- | --- | --- |
| 1 | **The God King's play-move cut-in shifts the page on a computer.** On the laptop the board slides 11 px right as the banner comes; on the wide desktop it slides 13 px left and the whole frame, the side menu included, moves 40 px. Phones don't move. Measured: the board's row (`.board-row`, centered) grows from the board's width to 690 px (laptop) and 1077 px (wide) while the banner is up, and the move list beside it (`section.mv-side`) shrinks from 330 to 280 px on the laptop. On the wide desktop `.gm-frame` itself narrows from 2025 to 1945 px, so its centering moves everything. | `god-king-banner--laptop-1366x768`, `god-king-banner--wide-2048x1152` (their JSON's `moved.around` lists every box that changed) | Take the cut-in out of the row's flow: `position: absolute` over `.board-wrap`, so it can be wider than the board without widening anything. Give the side columns fixed widths (a grid track, not a flex item that shrinks). Then add a check that `.board-row`'s box stays put through the cut-in. |
| 2 | **A boss battle on the tablet is a small board in an empty page.** The board is 464 px wide in a 1024 × 1366 window (45% of the width), and everything ends about 45% of the way down, leaving the rest of the screen blank. The boss stands at the window's left edge, drawn small and cut off at the left. | `boss-start--tablet-1024x1366`, `boss-power--…`, `god-king-…--tablet-1024x1366` | The battle's computer layout is sized by height for a short, wide window. A tall touch screen should get the phone's stacked layout scaled up (board at full width, the dock under it), or the computer layout sized by width. Pick one rule for "portrait and at least 768 px wide". |
| 3 | **The result screen on the tablet is a phone column with a giant board under it.** The result card keeps a phone's width while the move-by-move board below is 992 px wide, so the page scrolls 491 px to reach it. | `results-win--tablet-1024x1366`, `results-loss--tablet-1024x1366` | Lay the tablet out like the laptop does (the result beside the review board), or cap the review board at the result card's width. |
| 4 | **The result screen on phones runs past the bottom, and sideways on the small phone.** The page scrolls 347 to 469 px, and the move-by-move board starts below the fold on every phone. On the small phone the page also scrolls 6 px sideways, so it wobbles under a thumb. | `results-win--phone-s-360x740` (sideways), `results-*--phone-*` | Find the element that is 366 px wide on a 360 px screen (likely the review board's row with its arrows, or the XP box's minimum width) and let it shrink. The tall page is by design, but the space around the boss and pawn above the XP box could be tighter. |
| 5 | **The wide desktop's result screen leaves the bottom third empty.** The result column and the 680 px review board end at about two thirds of the height, and the board is only 59% of the window's height. | `results-win--wide-2048x1152`, `results-loss--wide-2048x1152` | Size the review board by the window's height, as the battle's board is (89% there), and center the pair vertically. |
| 6 | **Home on a computer and the tablet is mostly a giant pawn and empty room.** The profile card's pawn fills a third of the laptop's middle, the bot-watch board beside it is only 200 px, and on the wide desktop everything ends at about 60% of the height. The chat column says "Chat is off" in its middle, with nothing else in it. On the tablet the profile card alone is taller than a phone's whole home. | `home--laptop-1366x768`, `home--wide-2048x1152`, `home--tablet-1024x1366` | Cap the profile card's figure, give the bot-watch board the room, and fill the column's height (or center the content) on the wide desktop. |
| 7 | **A tall black box under the board on phones in a boss battle.** The dock's move list ("No moves yet.") is a dark panel in the light theme, about 230 × 240 px on the big phone, while the board above it is only 43% of the screen's height. It reads as a hole in the screen. | `boss-start--phone-l-430x932`, `god-king-menu--phone-390x844` | Draw the panel in the theme's surface color, or give some of its height to the board. Containers keep their size (Eric's rule), so the panel stays and only its color or height changes. |
| 8 | **The crate opening's strip is small and in a different place on each size.** On phones it sits in the top third with two thirds of empty blue under it. On the tablet it's in the middle, and on the laptop it's high again. On the wide desktop it's about 420 px wide in a 1500 px room. The reveal card moves around the same way. | `crate-opening--*`, `crate-reveal--*` | Center the strip and the card vertically in the layer, and size the strip's tiles by the room's width (with a cap) instead of a fixed size. |
| 9 | **Match screens on the tablet leave the bottom 40 to 55% blank.** In 50 v 50, Squads' game and Squads' votes the board is 628 px and everything ends about halfway down. | `crowd-match--tablet-1024x1366`, `squads-game--…`, `squads-votes--…`, `crowd-lobby--tablet-1024x1366` | The same rule as item 2: a tall tablet gets the stacked phone layout at a larger scale. |
| 10 | **Speech bubbles over figures.** On the result screen the boss's line ("Oh, snap…", "Snap! I win!") overlaps the boss's own figure at every size. In battle, on the laptop, the wide desktop and the tablet, the God King's bubble sits on his crown. | `results-win--*` (`bubbles[].overFigures` in the JSON), `boss-start--laptop-1366x768` | Another helper is on the bubbles. These stills are a ready check for that fix: the JSON flags a bubble that covers more than 15% of a figure's box. |
| 11 | **The coin pop-up's "Heads up" box sits in the top half on phones, and the page under it still scrolls** (112 to 324 px under the dim). | `coins-popup--phone-*`, `coins-popup--laptop-1366x768` | Center the box in the window (the "a big panel stands in the middle of its screen" lesson), and lock the page's scroll while it's open. |
| 12 | **The shop on a computer puts the Crate Key alone on a second row.** On the laptop that row is half below the fold, so the page scrolls 105 px for one card. | `shop--laptop-1366x768`, `shop--wide-2048x1152` | Five columns where there's room, or an auto-fit grid that keeps the row whole. |
| 13 | **The wide desktop's pages use a narrow middle.** The shop, crates, profile, ladder, settings and Handbook are a column of about 800 px in a 2048 px window. The right column is "Friends" with "Chat is off" floating in its middle, and the side menu sits at the far left, so about half the screen is blank on every page. | `shop--wide-2048x1152`, `profile--…`, `ladder--…`, `settings--…` | A wider content column on wide screens (two columns on the profile, the shop's grid allowed wider), and a chat column that shows its empty state at the top. |
| 14 | **The small phone's home cuts the player's name** ("Layout St…") in the profile card at 360 px. | `home--phone-s-360x740` | Let the name take the card's whole line, or shrink its font a step at 360 px. Test it with the longest real name (lesson: test at 360 px with the widest content). |
| 15 | **The 50 v 50 lobby scrolls 57 px on the small phone.** The quick chat's emoji row is below the fold. | `crowd-lobby--phone-s-360x740` | Take the 57 px from the seat grid's padding, or let the grid shrink on short screens. |

## Checked, and not a problem

- **No page scrolls sideways** except the small phone's result screen (item 4). Nothing is cut off at a window's edge, except the boss
  figure on the tablet (item 2), and two `.color-odds` boxes measured below the fold on the big phone's crate page while that page doesn't
  scroll. Those boxes aren't on screen in the stills; they're probably a closed section's content, and worth a look when someone is in that
  page.
- **The board fills its room on phones** (92 to 93% of the width at every phone size) and in battle on computers (83% of the laptop's
  height, 89% of the wide desktop's).
- **The town, the ladder's empty state, settings and the Handbook** look right at every size. Their scrolling is their content.
- **Dash's steal flying off the bottom** (Eric, Dec 2) didn't show here: the still is 0.45 s after his Clock Slap begins, and no `.dash-fly`
  was past any edge at any size. Its flight is short. A frame-by-frame look (`e2e/dash.spec.ts`' watcher, with a box check added) would
  catch it at the size Eric saw it.
- **The God King's command menu** opens over the board's bottom-left corner on phones (over your own back rank). It's a menu, so that's
  fine while it's open.

## Per screen

What each still's JSON measured: the page's scroll (down / sideways), the board's width and its share of the window, and anything else.

| Screen | Small phone | Phone | Big phone | Tablet | Laptop | Wide |
| --- | --- | --- | --- | --- | --- | --- |
| home | fits; name cut (14) | fits | fits | profile card huge (6) | pawn card, 200 px watch board (6) | bottom 40% empty (6) |
| town | fits | fits | fits | fits | fits | fits |
| boss-start / boss-power | 331 px (92%); black dock (7) | 360 px; black dock (7) | 400 px; black dock (7) | 464 px of 1024, boss cut off (2) | 640 px (83% of height) | 1024 px (89%) |
| god-king-menu | menu over the board's corner | same | same | as boss (2) | fits | fits |
| god-king-banner | no shift | no shift | no shift | no shift | **board +11 px** (1) | **board −13 px, frame 40 px** (1) |
| results-win / loss | scrolls 469, **sideways 6** (4) | scrolls 395 (4) | scrolls 347 (4) | scrolls 491, 992 px board (3) | fits | bottom third empty (5) |
| shop | scrolls 374 | scrolls 260 | scrolls 182 | fits | key alone, scrolls 105 (12) | key alone (12, 13) |
| coins-popup | box high, page scrolls (11) | same | same | centered | box high | fits |
| crates | long list | long list | long list | long list | long list | long list |
| crate-page | scrolls 62 | scrolls 71 | 2 boxes below fold | fits | scrolls 121 | fits |
| crate-opening / reveal | strip high (8) | strip high (8) | strip high (8) | centered | high (8) | strip small (8) |
| settings, profile, Handbook | scroll (content) | same | same | same | same | narrow column (13) |
| ladder | fits | fits | fits | fits | fits | narrow column (13) |
| crowd-lobby | scrolls 57 (15) | fits | fits | bottom half empty (9) | fits | fits |
| crowd-match | 331 px | 360 px | 400 px | 628 px, bottom 45% empty (9) | 584 px | 1056 px |
| squads-votes / game | 331 px | 360 px | 400 px | 628 px, bottom 40% empty (9) | 584 px | 1056 px |

## Notes on the tool

- **A moment is caught by waiting for its own sign:** Dash's slap from the app's power events, the God King's cut-in from
  `.fight-banner.king-cut`, a crate's strip from `.spin-tile`. A new moment adds a case the same way.
- **"Cut off" counts only what is drawn past the window** after every clipping parent. The app's root (`div#app`) shows up when the page
  scrolls, and the sheet's red line counts it as "1 cut off". Read the scroll number for those.
- **The tablet is the sixth size;** drop it with `STILLS_SIZES` when only the five matter.
