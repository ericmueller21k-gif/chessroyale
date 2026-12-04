# Brief: the outside audit, pass 2d (Squads lobbies and parties; fair play; town chat; Dec 4)

Same terms as notes/briefs/audit-pass1.md: Eric passed it along ("do nothing with it if nothing makes sense"), so each finding is a
claim to check against today's main first. Fair play, parties and accounts: full lane. Opus, xhigh. Part b (fair play, town chat) is
added below when Eric sends it.

The director's spot checks on main (Dec 4):
- a1 looks real: `squads-lobby.ts:1359` and `:1837` push `graceUntil(job)` whenever `firstAt` is set, while `settle` (`:2700`) waits for
  `sentAt + answerMs` on a fair job; `nextAlarm` (`:931`) then re-arms 20 ms out. Measure it first: count the alarms and storage writes
  over one fair job in a unit test before changing anything.
- a3 looks real: `squads-do.ts` `makeBattle` (`:732`) has no `isPaused` check, while `makeTowerFloor` (`:907`) checks "raid".

## Part a (Squads lobbies and parties)
1. Critical. `squads-lobby.ts` `halfWakes()` and `judgeWakes()` push `graceUntil(job)` (and `sentAt + answerMs`) for every unsettled job,
   but `settle()` won't settle at graceUntil for a fair job (waits `sentAt + answerMs`), a job asked of the engine server
   (`job.server === "asked"`: returns false), or one with a referee (waits `refereeAt + answerMs`). `nextAlarm` clamps a past time to
   `now + 20`, so the alarm fires, nothing changes, `persist()` writes, 50 times a second until the answer. And `server === "asked"` has
   no timeout: an eviction during `serve()` leaves the job stuck (and spinning) until the lobby closes, breaking token refunds,
   brilliant pay and fair-play holds. Fix: push only the wake each state really waits for; store `serverAt` and time the server ask out
   (fall back as on a failure); skip `storage.put` when nothing changed.
2. High. `SquadsParty.webSocketMessage()` (squads-do.ts) finds `known` by token for tower, boss and squads parties and attaches its id
   at once, but `PartyCore.connect()` (squads-party.ts) matches tower members by userId and boss/squads members by token with no userId
   check. So: in a tower party, account B with account A's token gets A's seat on its socket while a new member m2 sits with none; a
   refused hello after `known` matched closes the socket without restoring the attachment, so `webSocketClose()` disconnects `known`;
   and in boss and squads parties a different signed-in account on a shared device takes over the old seat. Fix: `PartyCore.connect()`
   refuses a token whose member has another userId (SQUADS_OTHER_ACCOUNT, as `SquadsCore.connect()` does); look up `known` by userId for
   tower as for crowd; restore the attachment on a refusal; re-attach when `known.id !== result.memberId`.
3. Medium. `SquadsParty.makeBattle()` for a boss party checks neither PAUSE_RAID nor PAUSE_BOSS_<id>, so a paused boss can be picked
   inside a party, and an open party keeps launching battles after PAUSE_RAID. Fix: check both before `openLobbyCode()`.
4. Low. `SquadsCore.lateTop()` changes `job.late` and `job.answers[id]` without `this.touch(lm)`, so the match may not be saved, and a
   replayed late message after an eviction can re-trigger `serverTop` / `lateChecks`. Fix: touch it; bound `r.lateChecks`.

The director's spot checks on part b (Dec 4):
- b1: `fairplay-duel.ts:1476` has `if (asked) continue;` as described. Real if a game unsettled at the first tick can settle without `want`.
- b2: `PoolSnap` (`fairplay-pool.ts:24`) holds rating, rd, ladder, peak and streak only, and `closePool` (`:145`) restores just those. Real
  if a placement-time pool can see games past 5; check what the pool does to games/wins/losses and Rank Protection.

## Part b (fair play, town)
1. High. `fairplay-duel.ts` `eventDeepCheck()`: on the first cron tick after a Weekly Cup, `advancePayouts()` stamps `asked_at` and calls
   it with `asked = false`; a game not yet settled (`fair_at` null, common for the final round) only counts as waiting, without `want`.
   When it settles later with no flag of its own, `s.want` stays unset, and the next tick (`asked = true`) hits `if (asked) continue;`,
   reads it as already dropped and returns "read": the winner's last game is never deep-checked, and /admin/events shows "checked".
   Fix: drop the payout-level `asked` shortcut; for a settled game with countable plies (`deepPlies`) and no `s.dm`, always `want` it.
2. High. `fairplay-pool.ts`: `PoolSnap` keeps only rating, rd, ladder, peak and streak. A player pooled during placements (ladder NULL)
   who plays to 5+ games in the pool and is released gets `ladder = NULL` back with games ≥ 5 and the pool games' W/L/D kept: an
   impossible row. And Rank Protection paid while pooled (`HAS_LADDER` passes on the pool's ladder) updates the snap only where
   `snap.ladder` is not NULL, so the release wipes points already paid. Fix: snapshot and restore games, wins, losses, draws, last_game
   and last_at; keep pooled players whose snap ladder is NULL out of `HAS_LADDER` until release.
3. Medium. `fairplay-duel.ts`: `residentDeep()` replaces `$.<side>` whole from a stale read, erasing `h`/`ht` that `residentHuman()`
   wrote meanwhile (with `human_wait` already 0); `lateNumbers()` rewrites the whole `checked` column. Fix: json_set only the keys each
   one owns.
