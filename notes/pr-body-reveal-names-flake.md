# The reveal's names check waits for the phone's board before it reads

"The reveal's names (Dec 23)…" in `squads-play.spec.ts` (new in #1700) failed once on #1704's run and passed on its retry: two sets of
places for the names where one belongs.

**Cause: the check's reading, not the reveal.** Just before that step the check makes the window 390 px wide, after 1920. For one frame,
13 to 16 ms after the reading began, the window was 390 px and the board still had its old 984 px. The names stood by that board, and
the check counted them. The reel starts at 450 ms, so it wasn't part of it. A player's board changes size only when their window does.

**Player-visible changes:** none. No app code changed.

**Checks**
- Changed, in "the reveal's names (Dec 23)…": read the names' places right after the resize → first wait until the window is 390 px and
  the board fits it, then read them as before. What it guards is the same: from the names' first frame until the reel has landed, no
  name moves by a pixel. It guards no rule in `eric.md`.
- Before: 2 of 30 tries failed under load (six at once on four cores), both with the 984 px board.
- After: 60 of 60 passed under the same load.
- It still catches a real move: with a name shifted by 1 px as the reel lands, it fails.

Lane: light (one test and a note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
