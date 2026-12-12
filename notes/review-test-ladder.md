# Review: PR #1376, the ranked 1 v 1 test ladder (head 46921f4b). Read-only, full lane, Dec 12.

**Verdict:** the gate holds. Two things to fix before merge (1, 2), one small leak (3), and two low items or nits (4, 5).

1. **Medium, sure (checked with SQLite's query plan).** LEFT_OUT scans the whole `users` table. Its new clause `SELECT id FROM users WHERE
   test_ladder = 1` (ranked-schema.ts:152) has no index; users_test, users_closed and users_resident do (accounts.ts:438-443), and LEFT_OUT's
   own comment says "never a scan". `EXPLAIN QUERY PLAN` gives `SCAN users` without the index and `SEARCH ... USING COVERING INDEX` with it.
   It runs on every ladder read for every player (the 1 v 1 and mode ladders, standings, places, counts). Fix: on the column
   (accounts.ts:390), `then: ["CREATE INDEX IF NOT EXISTS users_test_ladder ON users (id) WHERE test_ladder = 1"]`.
2. **Medium, sure in the code, likely in use.** A test game that ends after the switch is off still gets recorded: recordTestLadder and
   testEnd never check the switch again. Eric leaves a test game running and switches it off (rank reset, `test_ladder` NULL). Later it
   ends by flag, or by Win in another tab. His `ranked_1v1` row comes back (a placement against the bot), with a `ranked_conduct` leave
   mark if he'd walked away (a fee, and maybe a lock or delay on his real queue), plus a `test_ladder = 1` game row that only a reset
   with the switch on can clear. His real ranked play then starts from a bot game, and his profile shows "Test bot". The test path also
   skips the one-game-at-a-time check (index.ts:682-686 returns before `"playing" in first`), so several bot games can be open, each
   recording after Off. Fix: record nothing unless the switch is still on. Return early in recordTestLadder (the dodge path too), and add
   `AND EXISTS (SELECT 1 FROM users WHERE id = ? AND test_ladder = 1)` to the game row's INSERT (the rank and conduct rows follow it
   through `mine`). Return null rather than throw, so the room doesn't retry for hours. Optionally, refuse a second open test game.
3. **Low to medium, sure.** Other players can still see or feel the climbed rank in three places. Squads' turn-order badge
   (squads-do.ts:75-84) shows everyone in the match the climbed emblem. A Weekly Cup entry seeds from the climbed rating (events.ts:273),
   and the public event page lists the climbed rank (events.ts:1170-1174). A first ranked 50 v 50 or Squads match seeds that mode's rating
   from it (mode-ranks.ts:55-58), and the seed survives Off. Fix: in those reads, treat the 1 v 1 row as missing while `users.test_ladder
   = 1` (`LEFT JOIN ranked_1v1 r ON r.user_id = u.id AND u.test_ladder IS NULL`).
4. **Low, sure in the code, unlikely.** If an address leaves ADMIN_EMAILS while its switch is on, testLadderOn answers false and the
   account queues against real players with its climbed rank. It stays LEFT_OUT and can't switch off (the route needs an admin). Fix:
   when duelRoute finds `test_ladder = 1` on an account that's no longer an admin, run setTestLadder(off) before it queues.
5. **Nits.** The brief's GET question: `GET /api/admin/test-ladder/reset` changes nothing (405 for an admin, 404 for anyone else), and
   POST /reset has POST /test-ladder's checks (a fresh admin session; the Origin check, index.ts:244). But accounts-audit.test.ts:765-766
   tests the stale session only on the two GETs, never on the POSTs that change state. Make them `POST /api/admin/test-ladder` and
   `POST .../reset` (with `{}` a fresh admin gets 400 and 409, not 404), add POST /reset to the Origin table, and make the PR body say POST.
   Also, test-ladder dodges still count in ops (`gamesPlayed`, live.ts:192; `ranked.dodge` and `ranked.leave` in duel-do).

**Checked and fine.** The gate: non-admins get 404 with no read. A stale session can't switch or reset, though it can play once the
switch is on (only its own rank). No route takes another account's id, and a cross-site GET can't read the answer. The bot's seat: no
socket can hold it (account ids are 16 b64url characters, or `test-`/`res-` plus 12 hex, so "test-bot" can't collide). Test games can't
be watched, and testEnd checks the tester's seat. A report against the bot is refused, and the `tl-` Cancel only abandons the caller's
own seat. Fair play: no `pre`, `fair_at` set, NULL waits, no judgeAsks, and every settle, residents and wait query skips test games. The
normal path is unchanged: `here()`, `played()`, `nextAt` and recordFinished only branch on the mark. Stored data: both columns are
nullable (old rows NULL; reads use `= 1` or `IS NULL`), and reset and Off delete only the asker's rows. Logs carry account ids only;
emails appear only as `example.test` in tests. Play coins keep their caps, and reset doesn't clear them.
