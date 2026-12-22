# Brief: the board shrinks when a computer window is 1100 to about 1320 px wide (Dec 22, the layout audit's finding 24)

Branch `claude/wide-columns`, from main adafac768 or later. Read finding 24 and its cause in `git show origin/claude/layout-audit:layout/AUDIT.md`, and in `docs/rules/eric.md` the rules on the columns (Nov 25, Dec 22), the
board layout (Oct 25) and "Nothing hidden, nothing shifts".

**What's wrong:** at 1100 px a third column appears, and the board drops from 536 to 320 px in a raid or a party (600 to 424 alone); the raid's chat disappears and the bottom half of the window is empty.
At 1099 px it's all fine.

**What to build:** the three columns start only where the board is at least as big as it is one pixel below, by the audit's numbers about 1320 px in a raid or a party and 1280 px alone. Below that, today's layout
for 1024 to 1099 px carries on. Prefer one width for every screen that shares the frame, if no board gets smaller for it; say which you chose and why. The width is written once (CSS and TypeScript read
the same one), not the many `1100px` there are now. Check each `min-width: 1100px` for whether it's this rule or something else before touching it.
**Must stay the same:** every key size and 1536 x 730, to the pixel, in every mode (boss alone, raid, party floor, Last Stand, two boards, 50 v 50, 1 v 1, Squads, Hidden Boss's phases, the dungeon). Prove it with
before/after pictures compared by a script. In between, measure the board, chat and columns every 20 px from 1024 to 1400, before and after, as a table: the board never shrinks as the window grows.

**Eric's OK is needed:** this changes where a rule of his applies, and perhaps a guard test. Don't soften any guard. If one must change, write its old and new words in the body under "Needs Eric's OK". Make one picture for him,
plain, with big labels: a raid at 1100, 1200 and 1280 px, today above and new below, as `notes/sheets/wide-columns-for-eric.png`.

**Not yours, open in other branches:** the board's Squads panel in board-size.css (claude/layout-fixes-6), boss bars' names (claude/layout-fixes-7), dungeon-tokens/ (claude/dungeon-in-the-frame).
Targeted lane: typecheck, the changed specs, no sims. PR body (at most 40 lines) to `notes/pr-body-wide-columns.md`. One push when done, then the full sha to me and to the layout watch (session_01JuCWRu7VBPuoGq9pCztUtj).
