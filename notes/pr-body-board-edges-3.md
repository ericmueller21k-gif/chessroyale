Part 3 of the board's edges: Auto Chess, puzzles, replays and watched games now follow part 1's rule. What sits next to the board is 7 px from it and as wide as it, at every key size. Built on part 1 (`claude/board-edges-1`), so it merges after it.

**What players see**
- Auto Chess: the pieces taken in the fight have their own line under your row, and its room is always there. The board is slightly smaller to make room (about 3% at 360 x 640). At that size the fight's and result's words are a size smaller too.
- Auto Chess in other languages: the fight's and result's words use smaller letters when they are longer than the English. The box no longer grows and the page no longer scrolls.
- Puzzles: the line above and Retry line up with the board. There are no captured pieces. The stars and Retry's arrow are drawn, so every font gives the same height.
- Replays (boss battles and 1 v 1): the captured pieces sit under the board and follow each step.
- Watched 1 v 1: the names, clocks and captured pieces sit as they do in your own game.
- A bought board's frame is at most 4.5 px on puzzles and replays. On a replay it also shows whole; part of it used to be cut off.

**Lane:** targeted. No stored data, money or server logic changes.

**Checks changed (old → new); none is named in `docs/rules/eric.md`, none removed or skipped**
- `resign.spec.ts` (looser): the stepper is the review's width within 0.5 px → no wider than it, and at most 3 px narrower. The board is measured as drawn, not by its wrapper: it is drawn in whole screen pixels and the stepper now follows it.
- `boss-review.spec.ts`: the stepper and words are compared with the board as drawn, not its wrapper. Same tolerance.
- `autochess-board.spec.ts`: the gap above the action box starts under the captured pieces' line, not under your row. Still 4 to 24 px.
- `focus-mode.spec.ts`: 8 → 10 parts measured in a watched game (its captured pieces).
- `board-edges.spec.ts`, `board-ink.ts`: can also measure these screens. Same limits.
- New: four `board-edges` screens, the fight's words in six languages at every key size, unit tests for captured pieces.

**Ran on a396219be:** typecheck; `packages/app` 5,540 passed and 4 skipped (this branch adds no skip), `packages/server` 4,094, `packages/core` 725; `board-edges` 9 of 9; the language entries for these screens with both sets of letters; the touched tests in the specs above and the 1 v 1 puzzle tests.

**Left out**
- The 50 v 50's review list shows no captured pieces.
- In a fight, the labels "Lv", "pieces", "Income" and the side column's round line run longer in some languages. They did before this and no check measures them.

Stills: branch `stills/board-edges-3`, before and after at every key size (390 and 1366 in light too).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJGYbnh51WtvfvMRm
