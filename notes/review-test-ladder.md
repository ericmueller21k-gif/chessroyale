# Review: PR #1376, the ranked 1 v 1 test ladder (head 46921f4b). Read-only, full lane, Dec 12.

**Verdict:** the gate holds. Two things to fix before merge (1, 2), one small leak (3), and two low items or nits (4, 5).

1. **Medium, sure (checked with SQLite's query plan).** LEFT_OUT scans the whole `users` table. Its new clause `SELECT id FROM users WHERE
   test_ladder = 1` (ranked-schema.ts:152) has no index; users_test, users_closed and users_resident do (accounts.ts:438-443), and LEFT_OUT's
   own comment says "never a scan". `EXPLAIN QUERY PLAN` gives `SCAN users` without the index and `SEARCH ... USING COVERING INDEX` with it.
   It runs on every ladder read for every player: the 1 v 1 and mode ladders, your standing, places and counts (ladder.ts, SHOWN_*,
   MODE_SHOWN_*). Fix: `then: ["CREATE INDEX IF NOT EXISTS users_test_ladder ON users (id) WHERE test_ladder = 1"]` on the column (accounts.ts:390).
2. **Medium, sure in the code, likely in use.** A test game that ends after the switch is off still gets recorded. recordTestLadder and
   testEnd never check the switch again. Scenario: Eric leaves a test game running and switches it off in Settings (rank reset,
   `test_ladder` NULL). Later the game ends by flag, or by Win in another tab. recordTestLadder then creates his `ranked_1v1` row again (a
   placement against the bot) and, if he'd walked away, a `ranked_conduct` leave mark, which brings a fee and can lock or delay his real
   queue. It also writes a `test_ladder = 1` game row that only a reset with the switch on can clear. His real ranked play then starts
   from a bot game, and his public profile shows "Test bot". The test path also skips the one-game-at-a-time check: index.ts:682-686
   returns before the `"playing" in first` check, so several bot games can be open at once, and each records after Off. Fix: record
   nothing unless the switch is still on. Add an early return in recordTestLadder (the dodge path too), and put
   `AND EXISTS (SELECT 1 FROM users WHERE id = ? AND test_ladder = 1)` in the game row's INSERT, since the rank and conduct rows already
   depend on it through `mine`. When the switch is off, return null instead of throwing, so the room doesn't retry for hours. Optionally,
   refuse a second open test game.
3. **Low to medium, sure.** Outside the profile and the ladders, other players can still see or feel the climbed rank:
   - Squads' turn-order badge (squads-do.ts:75-84) reads `ranked_1v1` with no check, so everyone in the match sees the climbed emblem.
   - A Weekly Cup entry seeds from the climbed rating (events.ts:273), and the public event page lists the climbed rank (events.ts:1170-1174).
   - A first ranked 50 v 50 or Squads match seeds that mode's rating from it (mode-ranks.ts:55-58), and the seed survives Off.
   Fix: in those reads, treat the 1 v 1 row as missing while `users.test_ladder = 1` (`... LEFT JOIN ranked_1v1 r ON r.user_id = u.id AND
   u.test_ladder IS NULL`).
4. **Low, sure in the code, unlikely.** If an address leaves ADMIN_EMAILS while its switch is on, testLadderOn answers false, so that
   account queues against real players with its climbed rank. It stays LEFT_OUT and can't switch the ladder off (the route needs an admin).
   Fix: when duelRoute finds `test_ladder = 1` on an account that's no longer an admin, run setTestLadder(off) before it queues.
5. **Nits.**
   - The brief's question about GET: `GET /api/admin/test-ladder/reset` changes nothing (405 for an admin, 404 for anyone else). POST /reset
     has the same checks as POST /test-ladder: a fresh admin session, and the one Origin check (index.ts:244).
   - accounts-audit.test.ts:765-766 tests the stale-session refusal on the two GETs only, never on the POSTs that change state. Make them
     `POST /api/admin/test-ladder` and `POST .../reset`; with `{}` a fresh admin gets 400 and 409, both not 404. Add POST /reset to the
     Origin table too, and make the PR body say POST.
   - Test-ladder dodges still count in ops: `gamesPlayed` counts a dodge with no game row (live.ts:192), and so do `ranked.dodge` and
     `ranked.leave` in duel-do.

**Checked and fine:**
- **The gate.** Non-admins get 404 with no read. A stale session can't switch, reset or turn on, though it can play once the switch is on
  (only its own rank). No route takes another account's id. A cross-site GET can't read the answer.
- **The bot's seat.** No socket can hold it. Account ids are 16 b64url characters, or `test-`/`res-` plus 12 hex, so "test-bot" can't
  collide with one. Test games can't be watched, and watchers' messages are dropped anyway. testEnd checks the tester's seat.
- **Reports and Cancel.** A report against the bot is refused ("No such player."). The `tl-` Cancel only abandons the caller's own seat
  (abandon checks the uid).
- **Fair play.** Test games have no `pre`, `fair_at` is set, and `server_wait` and `human_wait` are NULL. judgeAsks is never called, and
  the settle, residents and wait queries all skip test games.
- **The normal path is unchanged.** `here()`, the `played()` refactor, `nextAt` and recordFinished only branch on the mark.
- **Stored data.** Both columns are nullable, so old rows read NULL, and every read uses `= 1` or `IS NULL`. Reset and Off delete only
  rows keyed by the asker's id.
- **Logs and the repo.** Logs carry account ids only. The only emails are `example.test` ones in tests. Coins stay under PLAY_COINS'
  caps, and reset doesn't clear them.
