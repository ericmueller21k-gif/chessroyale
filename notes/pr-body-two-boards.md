## The two-board match: a kit any dungeon starts with one call (Eric, Dec 17)
Eric: "start a new helper for the dual board thing, because we're gonna use that in the future for other dungeons and stuff." This takes over PR 5 of the Holiday Dungeon plan (#1497). It adds the kit and its test address; wiring rounds 3 and 6 is the dungeon's job.

### What changed
- `two-boards.ts` (new): `startTwoBoardMatch(...)` and the coordinator `TwoBoardMatch`. Each board is a Boss alone battle (SoloMatch). The coordinator adds your one clock (it runs while any board waits for you, at normal speed, and adds +10 once per move), the God King's one pool of charges and his board pick, and the joint result: win every board to win; a lost or drawn board, or your clock running out, ends it. It also handles Try again and Leave.
- `screens/TwoBoards.tsx` + `two-boards.css` (new): the boards stacked, each boss's portrait, name and state at its left, and the boss battle's dock under them (your pawn, your clock, the God King).
- `solo.ts`: `maiaFrom` and `sharedMaia()`, so both bosses use one Maia worker.
- `App.tsx`: the start call's screen, and the test address `/?twoboards=1` (switches tb1, tb2, tbmaia, tbpowers, tbclock, tbinc).
- `TWO_BOARDS` in settings; words in `two-boards-lines.ts`; `docs/areas/two-boards.md` (new, linked from the README); `docs/decisions/2026-12-17-two-boards.md`.

### What players see
Nothing yet: only the test address opens it, until the dungeon calls it. There you get two boards at once with one clock. When you tap the God King and pick a command, the boards he can act on glow, and the dock says "Tap the board he plays on." A won board stays, dimmed, with "You won this board." over it. The result card offers Try again and Back.

### For Eric
Square size: option B is built (28 / 37 / 48 px); a strict split would give 18 / 22 px on phones. The stills are on claude/two-boards-stills, in two-boards/.

### Tests
Unit: two-boards.test.ts (14), the solo tests, the boss kit. e2e: two-boards.spec.ts (3 tests, phone and desktop), boss-smoke (phone). @perf: the two-board match on a slow phone, p95 about 17 ms. CI runs the whole suite (solo.ts is traced to App.tsx).

### Checks changed (old → new)
None. One check was added to `e2e/perf.spec.ts`.

**Review fixes and Eric's layout (Dec 18)**
- Shared Maia (maia-gate.ts): a failed load's retry gets a fresh worker for both boards; one board's failure never closes the other's; a per-board reference count closes the worker once no board uses it; the Stockfish revive drops it for every board and tells the other.
- A computer's side menu leaves a two-board match after its confirm (a loss), then goes where it was asked (`twoBoardsNav`).
- Strike: `SoloMatch.kingCan` runs the runner's own tests, so a board glows only for a strike that's taken.
- Calls: the clock starts at the bank it shows (no +10 on each board's first move); a move after the deadline loses on time; Dash's stall holds the clock; a Last Stand empties the shared pool (kept, written down); the admin buttons and the pawn hop follow the top board.
- Layout (Eric: stacked on phones, side by side on wider): whichever gives bigger squares. Stacked: 360×640 28 px, 390×844 37, 430×932 42, tablet 52. Side by side: 900×700 43, tablet across and laptop 67, desktop 92. Sheet: `claude/two-boards-stills`, `two-boards/two-boards-key-sizes.png`.

**Changed checks (review round)**
- two-boards.test.ts: the starting bank BANK + 2×INC → BANK (and the same in the running, standing-still, running-out and Try again checks); FakeBoard gains `kingCan` and `struck`.
- New in two-boards.test.ts: Dash's stall holds the clock; a late move loses on time; a strike is offered only where it would be taken.
- New in maia-gate.test.ts, "a two-board match's one Maia (sharedMaia)".
- New in e2e/two-boards.spec.ts: the computer's side menu leaves after its confirm; "stacked on a phone (390 x 844), side by side on a computer (1440 x 900)".
- No guard test in eric.md touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
