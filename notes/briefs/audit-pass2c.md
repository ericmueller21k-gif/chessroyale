# Brief: the outside audit, pass 2c (ranked 1 v 1, mode ranks, matchmaker, Battle Tower, Weekly Cup, Hidden Room; Dec 4)

Same terms as notes/briefs/audit-pass1.md: Eric passed it along ("do nothing with it if nothing makes sense"), so each finding is a
claim to check against today's main first. Ranked points, prizes and stored data: full lane. Opus, xhigh. The auditor checked pass 2a's
open question and cleared it: `QueueCore.restrict()` sets `notBefore` only once, so polling doesn't reset a delayed player's wait.

The director's spot checks on main (Dec 4):
- 2c-a 2 is real as written: `duel-do.ts:287` `eventEnd` runs `core.advance()` and returns the report with no persist.
- 2c-b 5 (the admin's floor jump showing as a best) was decided in #1242: the doc says jumped floors show as the admin's best at once
  (admins only, pre-launch). Triage it as decided unless the auditor's path (a loss or a new run after the jump) writes something else.
- 2c-b 2: `tower.ts:912`'s UPDATE has no index leading with `kind` (indexes at :59-60). Check against #1242's tower.ts.

## Part a (ranked 1 v 1, mode ranks, rank protection, matchmaker)
1. High. `matchmaker.ts`: a cancel while the ticket is being seated waits on a 25 ms timer; `placeAll` calls the waiter at once, so the
   in-flight `ask()` resumes first and `told()` → `DuelGame.delivered(uid)` sets `delivered[c]`; then `cancel()` returns the code and
   index.ts calls `abandon(uid)` → `DuelCore.cancelled(c)`, which, seeing delivered, charges a dodge (-5/-10 RP and a ranked lockout)
   instead of excusing it. Fix: a `cancelling` set in Matchmaker, checked before `delivered`.
2. High. `duel-do.ts` `eventEnd()`: a late Weekly Cup game (flag or no-first-move deadline passed before the alarm) ends in memory and
   is reported to EventRoom without `persist()`: an eviction rolls it back, and `recordEventGame` doesn't write the ranked_1v1_games row
   the report named (fair play's asks, XP and coins, the Welcome Crate check). Fix: `await this.change(core, () => core.advance())`.
3. Medium. `ranked.ts` `recordDuel()`: `pairToday()` and `pairUnranked(pair.w)` are read once before the 4-try CAS loop while
   `newToday()` is read inside it, so a second quick game losing the race reuses the stale pair count and can pass
   RANKED_1V1.pair.gamesPerDay (3) or pointsPerDay (40). Fix: read them inside the loop.
4. Medium. `duel-do.ts` `persist()` sets `recording = true` before the storage put and setAlarm; a throw leaves it stuck (no retries,
   no `closeIfDue`). Also `DuelGame.fetch()` has the same post-await `this.record` null risk as `Lobby.fetch()` (pass 1, finding 9).
   Fix: reset on throw; re-check `this.record` after the awaits.

## Part b (Battle Tower, Weekly Cup, Hidden Room)
1. High. `hidden-room.ts`: once full, `q.starting = true`, and `challenge()`, `unrequest()` and `sweep()` all skip a starting request, with
   no expiry. If LiveHub throws making the fight before `started()`, the room stays locked until LiveHub is evicted or redeployed. Fix: a
   `startingAt`, cleared by `sweep()` after 30 s with NO_FIGHT to those queued; LiveHub always calls `started(start, null, …)` on error.
2. Medium. `tower.ts` `towerDeletes()` runs `UPDATE tower_runs … WHERE kind = 'party' AND instr(members, ?) > 0` on every account
   delete, including the idle-guest purge (up to 100 every 15 minutes): a full scan each time. Fix: a partial index on party rows, and
   skip the UPDATE for purged guests.
3. Medium. `events.ts` `rework()` and `undoDisqualify()`: moving a payout from 'void' back to 'held' keeps the old `asked_at`, so
   `advancePayouts` may mark it 'checked' at once ("The checks didn't finish") without waiting for fair play's deep check. Fix: reset
   `asked_at` to NULL there.
4. Medium. `events.ts` `disqualify()` (and `disqualifyBanned()` mid-event) during a running cup only sets `struck`, unlike
   `removePlayer()`, which forfeits the open board: the opponent and the round wait out the clock. Fix: forfeit the open game and wake
   EventRoom.
5. Low. `tower.ts` `setTowerFloor()`: losing a jumped floor or starting a new run afterward writes floor - 1 to the admin's `tower_best`
   and public profile. Fix: mark jumped runs so the bests skip them.
