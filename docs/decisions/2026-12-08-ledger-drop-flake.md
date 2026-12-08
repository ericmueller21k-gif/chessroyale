# The token drop test: its raids pinned (Dec 8, 2026)

- **What broke:** the `unit` job on #1332 failed once at `packages/server/test/ledger-do.test.ts:193`, "the same code's next match drops
  again": `tokens()` was 1, not 2. The same test passed on the parent commit.
- **The cause is the test's game.** The drop key was fine, and so was the write. The test's raids are random games: the room draws
  from `Math.random` for the boss's moves (no engine here) and for the moves played when nobody picks. Ann picks nothing, so her
  battle counts only by its length (`BOSS_TOKENS.minutes`, 5). In the CI log the first raid logged 59 boss moves and the second
  only 4. Seed 510 replays the same kind of game: Ann's side beats Smudgy in 4 min 33 s, a battle that counts for nothing, so no
  token. The game is right.
- **Ruled out:** (a) a second match reusing the first one's key. `startedAt` is set once, as a room's match begins, and a room never
  goes back to its lobby, so each match under a code has its own start. All 1,199 runs that got that far wrote two different keys.
  (b) the write still running when the test counted. `ring` awaits `rt.settle()`, which waits for everything handed to `waitUntil`.
- **The call:** the test pins its game (`Math.random` seeded with `mulberry32(1)`, as `match-end-save.test.ts` seeds its core with
  `mulberry32(7)`) and checks that the second battle counted before it counts tokens. The count stays 2. The server is unchanged.
- **Counts:** before, unpinned as on CI, 200 runs and none failed (the shortest of 400 raids was 6.5 minutes). Seeds 1 to 3,000, one
  run each: 6 failed (seeds 510, 1079, 1556, 1831, 2078, 2164), each on a raid Ann's side won in 4 min 32 s to 4 min 38 s. Three
  failed in the second match, exactly as on #1332, and three in the first, at `expect(stopped)`. That's about one raid in 1,000, or
  one run in 500. After: 200 runs of the fixed test as separate processes, and all 200 passed, the same two raids every time. A copy
  with seed 1079 fails at the new `counted()` check.
