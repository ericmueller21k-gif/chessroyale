Fixes items 2, 4, 6, 10 and 16 of the Squads playtest of Dec 17 (`claude/playtest-squads-stills`, stills/REPORT.md), and holds Eric's
column rule (one top line, one bottom line, equal gaps) for Squads at every computer size from 1100 px.

**What changed for players**
- **The frame from 1100 px, with no step down (2).** Squads uses the shared computer frame from 1100 px with a mouse, as on main: the
  board on the left, the tiny boards and the panel beside it, on the board's two lines. The standings column on the left shows only
  where the board is limited by the window's height (`SQ_SIDE`: width ≥ height + 684 px), where the full frame's board equals the narrow
  one's, so the board never gets smaller as the window widens. Narrower windows get the frame without the left column: the standings
  strip (two rows of four) sits under the tiny boards (under the cards in the votes), the panel runs to the board's foot, and side menu to
  board, board to column and column to the window's edge are one equal gap.
- **Bigger boards (Relay, before → after):** 1100 × 700 448 → 608, 1280 × 800 544 → 704, 1366 × 768 584 → 672, 1440 × 900 664 → 808;
  Pairs at 1280 × 800 568 → 704. 1536 × 730 (632) and 1920 × 1080 (984) keep the full frame with the standings column, unchanged.
  A tablet on its side gets the narrow frame, like the 1366 × 768 laptop.
- **The match where the votes are (16).** The board sits 44 px down, as in the votes.
- **"You" whole (4).** Your turn-order row sizes "You" to fit; on a computer the move column is 5.4em (was 6.3em).
- **The strip (6).** Two rows of four, names and clocks in 12 px type (was one row, 9 px).
- **Tablet upright, Relay (10).** The four tiny boards on one line, so the turn order shows all 8 rows. The board stays 632 px.

**Measured (top lines 44/44 everywhere):** 1100 × 700 foot 658/658, gaps 37/37; 1280 × 800 754/754, 65/65; 1366 × 768 722/722, 54/54;
1440 × 900 858/858, 33/33; 1452 × 768 (full frame) 722/722, 28/28; 1536 × 730 682/682, 28/28; 1920 × 1080 1034/1034, 28/28.

**Changed checks (old → new)**
- `e2e/desktop-board.spec.ts`, `NOW.squads` (the board sizes in "a computer: squads's board…" and the side-menu test): 1280 × 800
  504 → 704, 1366 × 768 584 → 672, 1440 × 900 664 → 808; 1920 × 1080 984 unchanged. "Never smaller than main's" still holds. Not a
  guard in docs/rules/eric.md; the guard ("Eric's column rule") is unchanged and passes.
- `e2e/desktop-board.spec.ts`, side-menu labels at 1280 × 800: unchanged from main (Squads shows icons there).
- New: `e2e/squads-three-boards.spec.ts`, "a computer window from 1099 to 1452 px": the board never smaller as the window widens, at least
  608 at 1100 × 700, « » clear of the clocks, "You" whole; from 1100 px the board and column on one top and one bottom line with equal
  gaps (±1), the votes too at 1280 × 800.

**Tests run locally:** desktop-board.spec.ts and squads-three-boards.spec.ts (both projects): 34 passed. Typecheck and
squads-reward-line.test.ts pass.

**Stills:** `claude/squads-frame-stills`, `stills/2026-12-18-narrow-frame/`: every key size for Relay and the votes, and 1280 × 800 before
and after.

**Lane:** targeted (layout, shared board-size.css).

**Left as is:** under 1100 px (the 900 × 700 key size) Squads keeps its old layout, as the 50 v 50 does there; bringing it into the frame
would change the 50 v 50's vote frame too (director's call, Dec 18).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
