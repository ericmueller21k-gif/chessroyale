# Everything around the board 7 px from it, and the pieces taken: the 50 v 50 and boss fights (1 of 3)

Branch `claude/board-edges-1`. Eric: everything around the board should "be that same distance from the board", flush with its edges, "not random distances from it".

**What a player sees**
- The nearest thing above and below the board is 7 px from it, and the rows are as wide as the board, at every key size. The clock bars are 4 px (6).
- The pieces taken stand under the board: a line of their own on phones and at 900 px, beside the arrows on an upright tablet and in a boss fight on a computer. Their room is always there. Looking back shows those taken by then. A piece a boss's power removed isn't counted.
- The 50 v 50's clock and a computer's cut line have no box. On phones its vote box, scoreboard and vote cards are as wide as the board, and the scoreboard shows one row fewer (2 at 360 x 640, 8 at 390 x 844, 10 at 430 x 932).
- Boss fights at 360 x 640: the board is 288 px (309), so nothing under it moves. The boss's bar keeps its 332 px there, centered over the board, for his name, his lines and a floor's folded parts. No figure in a bar is higher than it was. A tower party sees all four rows.
- A board's frame (Santa's, the rank boards') is 4.5 px at most over and under the board, 6.3 at its sides, so nothing stands on it.
- A raid at 900 x 700: the scoreboard starts 4 px under the dock's row (12), so it keeps its rows.
- The pie's tip is shorter. Two lines (French, Russian) are shorter where the narrower box cut them.

**How**: `--edge` in styles.css and `useBoardEdges` (or the boss dock's `lineUpWithBoard`) for the board's drawn place, written as the board sizes itself; `captures.ts` and `Captured.tsx` from the 1 v 1. PR 2 and 3 add their screens as lines in `SCREENS`, `e2e/board-edges.spec.ts`.

**Changed checks (old → new)**
- `e2e/focus-mode.spec.ts`: `inkGaps` moved to `e2e/board-ink.ts`, with the parts to measure passed in. Same limits (5.25 to 8.25).
- `e2e/public-profile.spec.ts`: both layouts read right after a resize → once they've settled. The test's own fault, on main too. Same limits.
- `e2e/match-screen.spec.ts`: the clock bars at least 5 px → 4.
- `e2e/battle-tower-shared.spec.ts`: the gap under a split bar 8 → 7.
- `e2e/panel.spec.ts`, the 50 v 50's box: 4 rows or more at 390 x 750 → room for 8 at 390 x 844 (6 shown at least: its gaps and the cut line use some) and 2 at 360 x 640.
- `e2e/crowd-play.spec.ts`, the box built once: at 390 x 750 → 390 x 844. Same limit.
- New `e2e/board-edges.spec.ts`: the 50 v 50, its vote, a boss alone, a raid, a party of four and a floor of three bosses at 8 key sizes: 7 px within 1, flush within 1 (a boss's bar at 360 x 640: centered), bars 4 px, the same boxes with none and all taken; a framed board on a phone and a computer; the first frame after a resize; and Babur's raid at 900 x 700, whose list keeps 130 px. It fails on main.
- New in `captures.test.ts`: looking back, a move just played, crossed-out moves, the row laid from the left.
- No guard's number changed.

**Stills**: branch `stills/board-edges-1`, `stills/` (before left, after right; every key size dark, 390 and 1366 light, all taken and none).

**Lane**: targeted. `BoardClock.tsx` is a shared part, so CI runs every spec.
**Ran**, plain, on the final code: the typecheck; core, app and server's unit tests; whole, on both projects: boss-bar, board-layout, board-edges, stranger (73 passed), crowd, boss-dock, desktop-board, public-profile (117).
Before the last fixes (the board's width written on the resize, the small window's list), not run again: bramble-whole, boss-bar-same, boss-side, battle-tower-shared, recluse, formats, tower-party, crowd-play, battle-tower, board-colors, match-screen, panel, and the specs of eleven bosses.
**Not run**: the frame rate (the frame loop and what the board draws aren't touched; `OwnBoard.tsx` only also sizes itself on the window's resize) and the rest of the suite: CI does.

Decision note: `docs/decisions/2026-12-30-board-edges.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDzowmF28zpqRaU3K
