# The deep check's queue is read from its ends (Dec 31, 2026)

The deep check's list and our program's late scan sorted every 1 v 1 game waiting for a deep check, each time they were asked. On a local
database with 8,000 waiting, listing one read about 40,000 rows, and an idle ask of the judge's list about 17,800, every 30 seconds.

Now each reads along the queue's own index, a tier at a time: the list looks through the newest 100 of each tier (`DEEP_SCAN`), the late
scan takes the oldest 100. The same asks read 922 and 383 rows (`packages/server/scripts/anticheat-db-cost.ts`).

The call: past the newest 100 of its tier, an older waiting game no longer moves forward for a report or its player's watch. Their new games are stored at
the right tier already.
