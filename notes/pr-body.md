## The token drop test: its raids pinned

The `unit` job on #1332 (head e83e1909) failed once at `packages/server/test/ledger-do.test.ts:193`, "the same code's next match
drops again": `expect(tokens()).toBe(2)` got 1.

**The cause is the test's game. The drop key and the write are fine.** The test plays two private raids through the room's alarms, and
they are random games: the room draws from `Math.random` for the boss's moves (no engine in unit tests) and for the moves played when
nobody picks. Ann picks nothing, so her battle counts only by its length (`BOSS_TOKENS`: 10 of your own moves or 5 minutes). Now and
then the raid ends in under 5 minutes, and that battle rightly drops nothing. In #1332's log the first raid logged 59 boss moves and
the second only 4. Seeded, the same thing replays: seed 1079's second raid is won in 4 min 38 s, its results are written
(`saveQueue` empty, `resultsSaved`), and `tokens()` is 1.

- **(a), the key, ruled out.** `startedAt` is set once, as a room's match begins, and a room never goes back to its lobby, so every
  match under a code has its own `drop:<code>:<start>:<ledger id>`. All 1,199 runs that reached the second match wrote two different
  keys. A real player can't hit this: two matches under one code are two rooms, minutes apart.
- **(b), the write still running, ruled out.** `ring` awaits `rt.settle()`, which waits for everything the room handed to `waitUntil`.
  In every failing run the second match's results were already written.

**What changed (the test only; the server is unchanged)**
- `ledger-do.test.ts`, the drop test: `Math.random` is seeded with `mulberry32(1)` (as `match-end-save.test.ts` seeds its core with
  `mulberry32(7)`). That seed's two raids are 46 and 52 minutes, the same on every run. A new `counted()` check, before the token
  count, says the second battle counted, so a change that makes the pinned game short fails there with its reason. If that happens,
  pick another seed. The count stays 2.
- `docs/decisions/2026-12-08-ledger-drop-flake.md`.

**Counts**
- Before, unpinned as on CI: 200 runs in a loop, 0 failed (the shortest of the 400 raids was 6.5 minutes).
- Before, seeded, seeds 1 to 3,000 (one run each, each seed its own pair of games): 6 failed (seeds 510, 1079, 1556, 1831, 2078 and
  2164). Each was a raid Ann's side won in 4 min 32 s to 4 min 38 s with none of her moves, against six different bosses. Three failed
  in the second match, exactly as #1332 did, and three in the first, at `expect(stopped)`. That's about one raid in 1,000, or one run in 500.
- After: 200 runs of the fixed test, each its own `vitest` process: 200 passed, the same two raids every time (30 repeats in one process
  showed identical games too). A copy of the fixed test with seed 1079 fails at `counted()`. The whole file: 5 of 5 passed.

**Player-visible:** none.

**Checks changed (old → new):** `ledger-do.test.ts` "a room that stops after writing the drop …": random raids → raids pinned by a
seed; one check added (the second battle counted). Nothing removed or loosened.

**Lane:** targeted (a test only). Area pages unchanged: how the area works didn't change.
