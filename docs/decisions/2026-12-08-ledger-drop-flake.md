# The token drop test: its raids pinned (Dec 8, 2026)

- **What broke:** `packages/server/test/ledger-do.test.ts:193` failed once on #1332's `unit` job: `tokens()` was 1, not 2.
- **The cause is the test's random game.** Its raids draw from `Math.random`. Ann picks nothing, so her battle counts only by its length
  (`BOSS_TOKENS.minutes`, 5). About one raid in 1,000 is won in 4 min 32 s to 4 min 38 s, and that battle rightly drops no token.
- **Ruled out:** a second match reusing the first's drop key (each match has its own `startedAt`; all 1,199 runs wrote two keys), and
  the write still running when the test counted (`ring` awaits `rt.settle()`). No real player can lose a token this way.
- **The call:** the test seeds `Math.random` with `mulberry32(1)` (as `match-end-save.test.ts` does) and checks that the second battle
  counted before it counts tokens. The count stays 2; the server is unchanged.
- **Counts:** seeds 1 to 3,000 unpinned: 6 failed. Pinned: 200 of 200 passed; seed 1079 fails at the new check.
