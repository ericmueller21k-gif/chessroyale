# The eval bar reads a real position (Dec 23, 2026)

- **What broke.** `e2e/stranger.spec.ts` failed once on a pull request because the whole match screen had gone down ("Something went
  wrong"). The Stranger's Storm throws the middle's pieces in the air, and the board is drawn without them. When your king was one of them,
  the eval bar asked chess.js about that board and it threw "missing white king". The bar shows for nobody, but it still works out its
  number. 1. e4 2. Ke2 and then the Storm broke it every time. His own king on d7 or e7 is thrown too. The same crash on Nov 28 was fixed in `pieceAt` alone.
- **The rule.** The eval bar reads the position a boss's shown board names (`evalFen`), else the game's own (`evalFenOf`). It read the drawn
  board before. The boards that stand for a real position (Chandy's shot, the Stranger's finisher, an item landing, a Dice Block's cast)
  name theirs, so the bar still changes as those moments land.
- **Hollow's dark** asked the same question to ring a king in check. It now uses the board's own `inCheckDrawn`, which answers no for a board without a king.
- **The guard.** `tower-boss-screens.test.ts` already plays every tower boss's moments at every step. It now also checks that the eval bar can read
  its position at each one, so a new boss is covered as he joins. The Storm's browser test walks your king to e2 first.
- **A failed browser test prints what its pages threw** (`saysPageErrors`, `e2e/helpers.ts`). The crash had read as a missing element.
