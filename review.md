# Review: #1139, HunChess AntiCheat (`claude/anticheat-unify` @ ae8f0694)

Read-only, full lane. **Verdict: fix M1 to M3 before merging (each is small); the minors can follow.** M1, M2 and m1 were reproduced
with a throwaway test on the PR's own fixture (`fairplay-duel-detection.test.ts`'s `poolGame`, `pooled`), not pushed. `check` is
green on ae8f0694; the full e2e run was still going when this was written.

## Findings

**M1 (major): any pooling is released by 1 v 1, so a 50 v 50 ban level (or a pending review) leaves the pool with no person.**
`duelRelevel` sends every pooled case to `poolAct` (`fairplay-duel.ts:1121`, `:1146`), and `poolAct` never asks how the player got in.
Repro: `setCase(ann, "pool", "detection", "level ban: 50 v 50 …")`, then 10 clean 1 v 1 pool games: the case goes to `watch` by
`anticheat`, "released: 10 clean pool games". A crowd ban-level hit while pooled is only a note (`raiseCase`, `fairplay.ts:489`), so
fresh crowd evidence doesn't stop it either. A player in review (reports, or the crowd's review level) who reaches 1 v 1's review
level is moved to the pool, which un-holds their results, and 10 clean games later the review is closed with nobody having looked.
This contradicts the PR's own decision note ("crowd-pooled players keep a person's Release") and `raiseCase`'s comment. Fix: store
the mode that pooled them on `anticheat_pool` (`mode`); 1 v 1's `poolRead` releases only `1v1` rows; a case in review stays in review
(a person's), so 1 v 1 pools only from none or watch. The lock can stay any-mode.

**M2 (major): one short game in the newest 10 blocks the release, and the sim never made one.** `decide.ts:88-93` needs all of the
newest 10 to have 12+ counted moves *and* the deep read. The sim's honest games are all 12 to 36 counted moves, so its "median 10
pool games, 3 days" assumes no short games. Repro: Ann plays 10 clean 60-ply pool games; one counts 4 moves (decided early, forced
moves), so poolRead says "9 of 10 solid" and she needs 10 more solid games in a row. With a share q of short games (resignations,
quick losses to the pool's engine users, a failed deep read), the expected wait is (1 − (1−q)^10) / (q·(1−q)^10) games: 19 at 10%,
42 at 20%, 115 at 30%. Fix: read the newest 10 *solid* games together and skip the short ones instead of letting them block. Short
games still never count, the lock still reads every game, and a resigning gamer still never reaches 10. Take q from the real-games
job's Lichess data.

**M3 (major): a timing tell.** Residents are spaced into the queue so "a person who queues meets them within seconds"
(`scripts/residents/resident.ts:5`). A pooled ticket can't meet one before `residentAfterMs` (15 s, `queue.ts:69`), so while the pool
is small every pooled search takes 15+ s on the queue screen's counter, against a few seconds before. The e2e asserts exactly that.
Fix (settings only): draw the wait per ticket from the normal wait range, about 2 to 8 s.

**m1: two releases at once write every `undone` event twice.** `closePool` reads the row and then deletes it in a batch
(`fairplay-pool.ts:127`). Repro: two `setCase(…, "watch", "anticheat")` calls at once over 3 pool games give 6 `undone` rows. A device's
post and a deep read for the same player can race like this, and Rank Protection would pay twice. Fix: `DELETE … RETURNING since,
snap` first, and write the restore and the events only when a row came back.

**m2: the `confirmed` hook can't find the cheater's victims.** The row (with `since`) is deleted at the ban, and `confirmed` carries
only `{from, locked, again}` (`fairplay.ts:147`). `purgeDuelGames` keeps games only for watch, review, pool or an open appeal, so the
pool games go 30 days after their end. Fix: at the ban, write one `confirmed` row per pool game (game, opponent, points), like `undone`.

**m3: past Maia's range the lock isn't 2× the review bar.** Only `above.*.start` is doubled (`decide.ts:45`). Over k games the bars
are 34 + 2.5(k−1) against 17 + 2.5(k−1): 1.43× at 10 games. Fix: double `step` too, or say so in the settings comment.

**m4: the lock shows.** A locked player is read as a resident (`residentsOf`), so their games' outcomes never carry a `judge` job again
(`fairplay-duel.ts:263`). It's visible in the game's socket, from the first game after the lock. Fix: still send the job and ignore
the answer, or accept it and note it.

**m5: the standard record isn't used.** `AcMove`, `AcGame`, `duelGame`, `asDuelInput`, `crowdGame`, `modeOutcome` and `strongest` are
read only by tests. The live paths still feed `FairMove` and `DuelGameInput`. Fix: delete them (simple beats flashy), or wire them in,
and say which in the area page.

**m6: `anticheat_events` has no index on `user_id` or `opp`**, but every guest sign-in (`fairPlayMoves`) and account deletion updates
by both, and nothing purges the table. Fix: two indexes.

**Nits.** n1: a row adopted for a player pooled before deploy (`adoptPool`, `since` = the case's last change) writes `undone` events for
games whose rating it never put back. Write the events only after the row's own time. n2: `crowdPicks` now calls `legalMoves` on boards
nobody picked (`lobby.ts:4419`). No number changes, but a throw there would now fail the round. Keep it lazy.

## The design gap (only 1 v 1 locks or releases)

The gap is small. The crowd pools honest players rarely: 0.7 per 1,000 strong players within 5 matches and none at ordinary strengths
(`reports/fairplay.md`), against 17.7 per 1,000 in 21 days in 1 v 1. Squads is unmeasured. Each of them waits for a person, and the pool
tab and digest already suggest their release. Simplest fix (it also closes M1): with the `mode` column, the crowd and Squads release
their own rows with the pool tab's existing "Release?" (`looksHuman`: 29 to 88% of honest players within 20 matches, 0 of full engine
users, `reports/fairplay-release.md`), applied automatically on a first pooling. A pool match at the ban level again locks them; today
it only adds a note. That is about 20 lines of code that's already tuned.

## Checked and fine

The scorers moved byte for byte (only imports differ: `duel-fairplay.ts`, `fairplay.ts` less the support lines, `boss-guard.ts` and
their tests). `crowdPicks` and `squadsPick` keep the old logic, and the sim's lock uses the same five numbers. `poolMayMeet` is
right, and an unpooled player meets a pooled one only through `banCheck`'s fail-open (pre-existing). Locked players' own moves are
skipped in 1 v 1 and the crowd's deep re-check, and their opponents' moves are still scored. A ban is never automatic. The tables
come in through the schema fingerprint. Deleting an account covers both tables. The release restores all five fields. A second
pooling goes to a person. No guard test of `docs/rules/eric.md` changed, and the changed checks match the PR body.
