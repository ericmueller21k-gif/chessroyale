# Layout fixes 12: two overlaps in medium-size computer windows

Branch `claude/layout-fixes-12`, from main; merge `claude/first-hour` (4ebb9ade6, #1745, about to merge: it puts "T34" in the numbers row) in first.
Light lane. Read `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md`, `docs/rules/eric.md`, `docs/areas/crowd.md`.

1. **50 v 50: the clock lies over the numbers over the board** (the layout watch's finding 102, on main today). At 1100 x 700 it covers your points
   and the cut line is off the board's edge; at 1200 x 768 and 1280 x 720 it covers the cut line; at 1366 x 768 11 px at "1 v 1 at move 43". Picture:
   branch `claude/layout-audit`, `layout/found/2026-12-24-main-crowd-clock-over-numbers.png`; its tool: `layout/tools/watch-cfrow.spec.ts`.
   Wanted: every number and label whole, the clock whole, one row of the same height, the board the same size and place, at every width from 900 to
   1920. Eric's way: **smaller text over bigger boxes**; nothing hidden, nothing moves as numbers change ("−12.5", "+112.5", "T34/50",
   "1 v 1 at move 43", a two-digit clock). No text under 11 px. The simplest rule that holds everywhere (a size by the row's own width), no list of
   window sizes.
2. **Battle Tower at 900 px wide: the item chip lies over the floor number.** Same rule: both whole, nothing else moves.

First look up why each is built as it is (code comments, `docs/decisions/`, `docs/history/`). If Eric asked for the thing you'd change, stop and tell
the director. The held change #1679 (`claude/wide-columns`) rebuilds the medium windows' columns: don't use it, don't fight it.

One check each in an existing spec, at 900, 1100, 1200, 1280 and 1366 wide with the widest numbers. Key-size sheet of a 50 v 50 plus 1100, 1200 and
1280; look at every cell. A decision note of five lines, the area page's line, PR text in `notes/pr-body-layout-fixes-12.md` (40 lines at most).
Push, send the director the sha and one before/after picture. About an hour.
