Part 3 of the board's edges: Auto Chess, puzzles, replays and watched games now follow part 1's rule. What sits next to the board is 7 px from it and as wide as it, at every key size. Parts 1 (#1962) and 2 (#1969) are merged in.

**What players see**
- Auto Chess: the pieces taken in the fight have their own line under your row, and its room is always there. The board is slightly smaller to make room (about 3% at 360 x 640). At that size the fight's and result's words are a size smaller too.
- Auto Chess in other languages: the fight's and result's words use smaller letters when they are longer than the English. The box no longer grows and the page no longer scrolls.
- Puzzles: the line above and Retry line up with the board. On a 320 px phone the stars stand without the word "Difficulty". There are no captured pieces. The stars and Retry's arrow are drawn, so every font gives the same height.
- Replays (boss battles and 1 v 1): the captured pieces sit under the board and follow each step.
- Watched 1 v 1: the names, clocks and captured pieces sit as they do in your own game.
- A bought board's frame shows whole on puzzles and replays, at most 4.5 px over and under the board. The page's background used to hide it on a puzzle and cut it off on a replay.

**Lane:** targeted. No stored data, money or server logic changes.

**Checks changed (old → new); none is named in `docs/rules/eric.md`, none removed or skipped**
- `resign.spec.ts` (looser): the stepper is the review's width within 0.5 px → no wider than it, and at most 3 px narrower. The board is measured as drawn, not by its wrapper: it is drawn in whole screen pixels and the stepper now follows it.
- `boss-review.spec.ts`: the stepper and words are compared with the board as drawn, not its wrapper. Same tolerance.
- `autochess-board.spec.ts`: the gap above the action box starts under the captured pieces' line, not under your row. Still 4 to 24 px.
- `focus-mode.spec.ts`: 8 → 10 parts measured in a watched game (its captured pieces).
- `ranked-1v1.spec.ts`, an upright tablet's end page: at most 24 px from the board to the chat → the captured pieces' line starts 7 px (within 1) under the board, and at most 24 px from its foot to the chat.
- `champion-capsule.spec.ts`: waits up to 5 s → 30 s for the first champion (their drawings are slow on a cold GitHub machine).
- `board-edges.spec.ts`, `board-ink.ts`: can also measure these screens. Same limits.
- New: four `board-edges` screens, a framed-board test for puzzles and replays (Santa's Board and a rank board, whole on all four sides, every key size), the fight's words in six languages at every key size, unit tests for captured pieces.

**Ran on 7f80f8e11, all passing:** typecheck; `packages/app` 5,583 (4 skipped, none by this branch), `packages/server` 4,105, `packages/core` 730; `board-edges`, `match-menu`, `ranked-1v1` and `autochess-board` whole. The run on e477444c4 had 3 failures, all fixed here: the puzzle's line at 320 px, the tablet check above, and Auto Chess's gear on a computer (now 5 px clear of the opponent's block).

**Left out**
- The 50 v 50's review list shows no captured pieces.
- In a fight, the labels "Lv", "pieces", "Income" and the side column's round line run longer in some languages. They did before this and no check measures them.
- Older, in every mode: a hairline gap between the squares and a bought frame at some sizes, and the tail of a "g" in a 1 v 1's name reaches up to 1 px over the frame.

Stills: branch `stills/board-edges-3`, before and after at every key size (390 and 1366 in light too).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJGYbnh51WtvfvMRm
