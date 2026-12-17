# HunChess AntiCheat: one block, the silent pool (Dec 2, 2026)

Eric, Dec 2: "consolidate all the anti cheating into a singular block"; "a silent cheater only pool"; "7-10 is fine". The design is
the director's brief; the numbers are `reports/anticheat-pool.md`, rerun on the shipped rules.

- `packages/anticheat` holds the scorers (moved from core), the standard move record, the 1 v 1 and crowd adapters and the decision.
- 1 v 1's review level pools quietly. The lock is at 2 times the review bars, and locked players' moves are never scored again. A
  release takes 10 pool games of 12+ counted moves that read clean together on the deep check, and it puts their 1 v 1 rating back. A
  second pooling within 90 days goes to a person.
- Calls made: each mode keeps its own measured bars and the strongest outcome stands, since summing evidence across modes waits for a
  multi-mode sim. Only 1 v 1 pool games lock or release, so crowd-pooled players keep a person's Release. Rank Protection reads
  `anticheat_events`. The 50 v 50 score stays until the sim shows the new one is as good.
- Changed the same day by the review's fixes ([2026-12-02-anticheat-unify-fixes.md](2026-12-02-anticheat-unify-fixes.md)): the pool row keeps
  the mode that pooled them, the crowd's pooling is released by "Looks human now" and locked by a pool match at its ban level, and the
  release passes short games over.
