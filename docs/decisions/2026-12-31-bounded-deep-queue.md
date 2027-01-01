# The deep check's queue is read from its ends (Dec 31, 2026)

The deep check's list and our program's late scan sorted every 1 v 1 game waiting for a deep check, each time they were asked. On a local
database with 8,000 waiting, listing one read about 40,000 rows, and an idle ask of the judge's list about 17,800, every 30 seconds.

Now each reads along the queue's own index, a tier at a time: the list looks through the newest 100 of each tier (`DEEP_SCAN`), the late
scan takes the oldest 100. The same asks read 922 and 383 rows (`packages/server/scripts/anticheat-db-cost.ts`).

So a waiting game is found by its tier, whatever its age. When a case or a report comes after a game settled, the player's games already
waiting go up to the tier a new one would get, in the same write as the case: 0 for a review or the pool, 1 for watch, 0 for the game a
report is about (`fairplay-queue.ts` `raiseWaits`). Games that were waiting before this rule go up when their wait would have ended
(`endStaleWaits`, `deep.waitDays` after the game), so none is dropped unread.

The call: only that player's side goes up. Their opponent's side of the same game keeps its own tier, and its wait ends as any other's.
