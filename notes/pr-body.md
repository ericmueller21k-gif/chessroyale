## The result page's review board fills its column on a computer

Eric, Dec 2: the "Your game, move by move" board was about 530 px in an 800 px column with empty space around it. Nothing normally fills that space: the review's column only ever holds the review (the stepper, Est. rating, the board and its caption). The board was capped at 680 px in `styles.css` ("about double" the phone's, set when the page was the 1100 px column) and also limited to the window's height less 184 px. The page has since grown to the whole window beside the side menu, so from about 1366 px wide the cap was what sized the board.

**What changed** (computer only; the phone's layout is untouched, as every rule is inside the computer media query):
- No 680 px cap. The board is as wide as its column or the window's height less 200 px (the heading, the stepper, Est. rating, two lines of caption and the page's padding; 234 px when the game had a brilliant line). Measured: 880 px at 1920 × 1080 (was 680), 1240 at 2560 × 1440 (was 680), 647 at 1280 × 1024 (column-limited), with no scroll at any of them.
- The caption under the board keeps two lines' height, so a step never changes the column's height (the page re-centers on its tallest column, so a caption going from one line to two would have moved everything). A solo caption wraps to two lines on a board narrower than about 650 px and would have scrolled before.
- The result's column (title, boss and pawn, XP, coins, quests, buttons) is centered vertically beside the now taller review.
- Cost of the call: the second caption line takes 16 px from the board on a short window (400 px at 1280 × 600, was 416; 568 at 1366 × 768, was 584).

**Lane:** light (CSS only, no new logic), with one focused check added to the existing spec.

**Checks changed (old → new):**
- `e2e/boss-review.spec.ts`, "a boss battle alone: one board stepped…": added, on the computer project only: at 1920 × 1080 the board is at least min(its column, the window's height − 200) − 2 px and over 800 px, the stepper and caption are in the window with no scroll, and a step keeps the board's place. Nothing removed or loosened; no guard of `docs/rules/eric.md` changed.

Ran locally: `e2e/boss-review.spec.ts` "alone" (phone and desktop) and `e2e/boss-result.spec.ts` (desktop), all passing.

Still (computer, 1920 × 1080): branch `stills/results-board-bigger`, `results-board-bigger/computer-1920x1080.png`.

Decision: `docs/decisions/2026-12-02-results-board-bigger.md`.
