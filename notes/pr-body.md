# 50 v 50: the standings stay where you scroll them, your row pinned on top; the move-by-move covers the window

Eric, Dec 2 (a ~2000 × 1100 window): the standings list jumped back toward the top at every new action and showed empty space; he wanted
his own row pinned above number 1 with his real place; and "Your game, move by move" showed two cut-off boards either side of its panel.

**What players see**
- **Computer, 50 v 50:** the standings rows scroll inside the table and stay exactly where you leave them through picks, reveals, re-sorts
  and cuts. The header stays in view, and your row is pinned under it, above row 1, with your real place and every column. Your row also
  stays in its real place in the list, so first place shows you twice. The table keeps its place and height, on the board's top and bottom
  lines.
- **Phone, 50 v 50:** the scoreboard under the board already always shows your row, so it is unchanged. The full list (the sheet a tap opens)
  now pins your row over row 1 when you're in the list shown, and its rows scroll under it.
- **End screen:** "Your game, move by move" / "Why you went out" covers the whole window, with its content in the same column in the middle.
  Nothing of the end screen shows beside it at any size.

**Cause and fix**
- The scoreboard column (`.tower-side`) was the scroller. `board-foot.ts` padded it to put the table's top on the board's top, and it
  measured the table's top on screen after every render. When the list was scrolled, that measurement included the scroll, so each render
  added the scroll to the padding and the list jumped back. Now the rows scroll inside the table (RaceTower `pin`: `.tower-scroll`,
  `overflow-anchor: none`) and the column never scrolls. The measure reads the table's laid-out top (`+ scrollTop`), which also fixes the same
  jump in a raid's scoreboard, whose column still scrolls.
- `.breakdown` was a fixed 640 px column with nothing behind it. It now covers the window (`inset: 0`, side padding
  `max(16px, 50% - 304px)`), and its content keeps the same 608 px column.

**Checks (old → new)**
- `e2e/desktop-board.spec.ts`, "a computer's 50 v 50 (Eric, Nov 26)…": added. Your row is pinned under the header, and its place matches
  your row in the list. The rows' `scrollTop` stays at 400 on every frame through two reveals, and the table never moves. Nothing was
  changed or removed.
- `e2e/crowd.spec.ts`, "Crowd 50 v 50: plays your team's turns … and results": added. At 2000 × 1100 and 390 × 844, every point of
  the window (an 11 × 11 grid) belongs to the move-by-move panel, and its column is no wider than 608 px. Nothing was changed or removed.
- No guard test in `docs/rules/eric.md` was edited. I checked the column rule locally by measurement: the table's top and foot match the
  board's and the chat's at 1920 × 960, 1536 × 730, 2000 × 1100 and 1280 × 800. The full guard runs in CI.

**Lane:** targeted. Both touched tests pass locally (desktop 23 s, phone 3.5 min). Typecheck is clean.
Decision: `docs/decisions/2026-12-03-crowd-standings-scroll.md`. Area page: `docs/areas/crowd.md`. Lesson: `.claude/LESSONS.md`,
`docs/history/lessons.md`. Stills: branch `stills/crowd-standings` (before/after, desktop and phone, for each of the three).
