# The 50 v 50's names on the top row stay inside the board

Layout audit, finding 95. Stacked on #1700 (`claude/layout-fixes-11`): merge that first. A name stands on top of its square, so on the
board's top row it stood 12 to 34 px above the board, over the clock, the cut line and "Black team is choosing". Main has it too.

**What players see**
- **50 v 50 and raids:** on the board's top row, a name is at the top of its own square, inside the board, with its "+N" right under it at
  the right. Every other row is as before.
- **Phones only:** when the square just below has picks too, both names take one line, and a long one is cut with "…". A phone's square
  can't hold two names of two lines and a "+N". Larger boards keep two lines.
- There is no new text.

**How:** `CrowdGhosts` marks the top row, and a few lines of CSS stack the name and the "+N" there. Nothing is measured.

**Checks**
- New in `crowd.spec.ts`: "the 50 v 50's names on the top row (Dec 23)…". Names of one and two lines on both corners, the d, f and g files,
  and under two of them, at every key size: all on the board, in their own square, none over another name or a "+N". It fails at all
  eight sizes on the code before.
- Changed or removed checks: none.
- Run locally and passing: that check, "the 50 v 50's ghosts (Dec 23)…", both tests in `crowd-scoring.spec.ts`, the typecheck.

**Worth knowing:** the name and the "+N" now cover part of the piece on their own square, and in the left corner the board's row number.
In other rows a name covers the piece above it by the same height.

Stills, before and after, every key size: `stills/crowd-top-names` at `33e127ca3`.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
