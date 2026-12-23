# The eval bar reads a real position (Dec 23, 2026)

- **What broke.** The Stranger's Storm throws the middle's pieces in the air, and the board is drawn without them. When a king was one of them
  (yours, or his own on d7 or e7), the hidden eval bar asked chess.js about that board, and the whole match screen crashed. The Nov 28 fix for
  the same error covered `pieceAt` alone.
- **The rule.** The eval bar reads the position a boss's shown board names (`evalFen`), else the game's own (`evalFenOf`). It never falls
  back to the drawn board. Hollow's check in the dark uses the board's own `inCheckDrawn`, which copes with a missing king.
- **The guard.** `tower-boss-screens.test.ts` checks at every step of every tower boss's moments that the eval bar can read its position. The
  Storm's browser test walks your king to e2 first.
- **Failed browser tests** print what their pages threw (`saysPageErrors`, `e2e/helpers.ts`).
