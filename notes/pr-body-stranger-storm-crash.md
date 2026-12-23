# The Storm no longer crashes the match when it throws a king

**What players saw.** Against the Stranger, the match's whole screen could turn into "Something went wrong" as his Storm of Two Worlds opened.

**Why.** His landing throws the middle's pieces in the air, and the board is drawn without them. If a king was one of them (yours walked to the middle, or his own on d7 or e7), the eval bar asked the chess rules about a board without a king, and chess.js refused it. The bar shows for nobody, but it still works out its number. It looked like a flaky read in `stranger.spec.ts:101`.

**The fix.**
- The eval bar reads the game's position, or a real one the boss's moment names (`evalFenOf`). It no longer falls back to the drawn board.
- Hollow's "king in check in the dark" could fail the same way. It now uses the board's own check for drawn positions.
- Its own commit: a failed browser test prints the errors its pages threw (`saysPageErrors` in `e2e/helpers.ts`).

**Player-visible changes.** None besides the crash being gone.

**Checks changed (nothing loosened)**
- `tower-boss-screens.test.ts`: every tower boss's moments, caster, board and jolt → those, and the eval bar can read its position at every step.
- `boss-ui-order.test.ts`: new check with your king and his thrown, the board both ways up.
- `stranger.spec.ts:101`: two quiet first moves → 1. e4 2. Ke2, so your king is thrown every run. The page's errors were checked at the end only → at every turn too.

**Runs of the Storm's browser test, five at a time**

| Game | Test | Passed |
| --- | --- | --- |
| before | old | 20 of 20 (it needed luck to hit this) |
| before | new | 0 of 20, "Invalid FEN: missing white king" |
| fixed | new | 20 of 20 |

With main and #1710 merged in: the Stranger, Chandy, Hollow and boss smoke specs on a phone (45 passed, 1 skipped), all app unit tests (4,667) and the typecheck. After the last merge of main (#1707): the typecheck and the three unit test files above.

Lane: boss. It touches the shared board and test helper, so CI runs the whole suite. Why and how: `docs/decisions/2026-12-23-eval-bar-real-position.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsL2gXAHrjzLqpVcvi
