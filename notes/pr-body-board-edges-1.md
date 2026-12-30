# Everything around the board 7 px from it, and the pieces taken: the 50 v 50 and boss fights (1 of 3)

Branch `claude/board-edges-1`. Eric: everything around the board should "be that same distance from the board", flush with its edges, "not random distances from it".

**What a player sees**
- The nearest thing above and below the board is 7 px from it, and the rows are as wide as the board, at every key size. The clock bars are 4 px (6).
- The pieces taken stand under the board: a line of their own on phones and at 900 px, beside the arrows in a boss fight on a tablet or computer. Their room is always there. Looking back shows those taken by then. A piece a boss's power removed isn't counted.
- The 50 v 50's clock and a computer's cut line have no box. On phones its vote box, scoreboard and vote cards are as wide as the board.
- Boss fights at 360 x 640: the board is 288 px (309), so nothing under it moves. A boss's name is never under 12 px; beside a long one the status takes two rows. A tower party sees all four rows.
- The pie's tip is shorter. Two lines (French, Russian) are shorter where the narrower box cut them.

**How**: `--edge` in styles.css and `useBoardEdges` (or the boss dock's `lineUpWithBoard`) for the board's drawn place; `captures.ts` and `Captured.tsx` from the 1 v 1. PR 2 and 3 add their screens as lines in `SCREENS`, `e2e/board-edges.spec.ts`.

**Changed checks (old → new)**
- `e2e/focus-mode.spec.ts`: `inkGaps` moved to `e2e/board-ink.ts`, with the parts to measure passed in. Same limits (5.25 to 8.25).
- `e2e/crowd.spec.ts` "the players' list keeps the ✓'s room": read from a resized window's first frame → from its second (the list's width follows the board's, written just before that frame is drawn). Same limits.
- New `e2e/board-edges.spec.ts`: the 50 v 50, its vote, a boss alone, a raid and a party of four at 8 key sizes: 7 px within 1, flush within 1, bars 4 px, the same boxes with none and all taken. It fails on main.
- New in `captures.test.ts`: looking back, a move just played, crossed-out moves, the row laid from the left.
- No guard's number changed.

**Stills**: branch `stills/board-edges-1`, `stills/` (before left, after right; every key size dark, 390 and 1366 light, all taken and none).

**Lane**: targeted. `BoardClock.tsx` is a shared part, so CI runs every spec.
**Ran**, on f5682f46f: the typecheck; all of core, app and server's unit tests; with GitHub's letters boss-side and silly-fit (165 passed); plain board-edges, focus-mode and the boss, crowd, tower and still tutorials (65 passed). On 775d780df, before main was merged in: board-edges, desktop-board, board-layout, boss-dock, tower-party, boss-bar-same, focus-mode, hidden-boss-room, crowd and crowd-play with GitHub's letters (164 passed).
**Not run**: the frame rate (the frame loop and the board's drawing aren't touched) and the rest of the suite.

Decision note: `docs/decisions/2026-12-30-board-edges.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDzowmF28zpqRaU3K
