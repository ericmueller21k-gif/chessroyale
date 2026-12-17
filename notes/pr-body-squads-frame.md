Title: Squads: the frame starts where its board is the bigger; "You" whole in the turn order; the strip and the tablet's tiny boards fit

Fixes items 2, 4, 6, 10 and 16 of the Squads playtest of Dec 17 (`claude/playtest-squads-stills`, stills/REPORT.md).

**What changed for players**
- **No step down at 1100 px (2).** Squads' computer frame (standings column, board by the height less 92) now starts only where its
  board is at least the layout under it gives: width ≥ height + 534 px (`SQ_FRAME`, one query in board-size.css, styles.css and the
  code). 1100 × 700: board 320 → 450 (as at 1099), « » clear of the clocks. 1280 × 800: 504 → 550 (relay), no empty band. At 768 px tall
  the frame starts at 1302 px (518 → 520). Laptop 1366 × 768, desktop 1920 × 1080 and the tablet across are unchanged.
- **The match where the votes are (16).** In the frame the board, the tiny boards and the standings' box sit 44 px down, as in the
  votes (they were 52).
- **"You" whole (4).** Your turn-order row sizes "You" to fit and gives "Your turn · play now" the rest. On a computer the move column is
  5.4em (was 6.3em; "exd8=Q+" is at most 5.34em), so other names get about 12 px more.
- **The strip in a computer's column (6).** Two rows of four, names and clocks in 12 px type (was one row, 9 px: "Kniq…").
- **Tablet upright, Relay (10).** The four matches' tiny boards are on one line, so the turn order gets 157 px and all 8 rows (was 77,
  4 rows). The board stays 632 px.
- Other modes: unchanged. Squads leaves the shared frame's selector lists and gets its own frame block. The leaderboard's `--scr` rule
  skips `.sq-arena`.

**Changed checks (old → new)**
- `e2e/desktop-board.spec.ts`, "a computer: squads's board…": `NOW.squads["1280x800"]` 504 → 568 (Pairs keeps the layout under the
  frame there). This test doesn't guard a rule in docs/rules/eric.md. The guard (Eric's column rule, 1536 × 730 and 1920 × 960) is
  unchanged and passes.
- New: `e2e/squads-three-boards.spec.ts`, "a computer window from 1099 to 1366 px": the board never smaller as the window widens at one
  height, at least 448 at 1100 × 700, « » clear of the clocks, "You" whole, and the match's board top equal to the votes'.

**Tests run locally:** the new check, the turn-order test (phone and desktop), the board-size test and the column-rule guard (desktop),
and the 900 px strip and phone-bar tests. Typecheck and the starred unit test pass.

**Stills:** `claude/squads-frame-stills` (2320cbaa7): before and after at 1099, 1100, 1280 × 800, 1302 × 768 and all 8 key sizes.

**Lane:** targeted (layout, shared board-size.css).

**Left as is:** below the frame (900 to 1301 px), the votes' board (530 at 700 tall) is bigger than the match's (450). That was already
true at 900 × 700, and it's the votes' layout.
