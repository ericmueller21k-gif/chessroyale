## HunChess AntiCheat: one block for every PvP mode, with the silent pool

Eric, Dec 2: "consolidate all the anti cheating into a singular block"; "putting them in a silent cheater only pool until more games are
played to confirm or auto release"; "7-10 is fine". Brief: `notes/briefs/anticheat-unify.md`; the review's fixes:
`notes/briefs/anticheat-unify-fixes.md`. **Full lane** (fair play, matchmaking, stored data): two new D1 tables.

**Honest players first** (the pool sim on GitHub's runners, 3 × 6,000 players for 21 days, theory skipped as on main, **every game's
length drawn from real games**): **1.6 honest players pooled per 1,000** (25 of 15,888), **none locked**, none sent to a person; 12
released after a **median 30 pool games (6 days)** with their 1 v 1 rating put back, and 13 still pooled when the 21 days ended (a median
10 days in). Engine users: 37% locked or sent to a person; pooled ones still cheating there, 74% locked (median 9 pool games). With the
bank's whole games the first report had 17.7 pooled, released in 10 games (3 days), 68% and 92%: real games are shorter, so there's less
evidence both ways. A solid game at 8 counted moves instead of 12 releases honest players in 19 games (4 days) but frees 15% of release
gamers against 5.4%: **the director's call**; the code ships 12. `reports/anticheat-pool.md`, "Rerun with real games' length".

**Short games, measured** (the review's M2): 1,120 real Lichess sides (2+1 and up, rated, no bots) through the game's own judge:
**68% have fewer than 12 counted moves** (median 8; 85% below 1200, 46% above 2100). Before the fix one short game among the newest 10
restarted the count, so a release almost never came; now short games are passed over. `reports/duel-short-games.md`.

**What changed**
- `packages/anticheat`: the scorers moved from core (fair play's signals, 1 v 1's level, the boss results guard), the crowd's and Squads'
  adapters (`noteFair` builds picks with `crowdPicks`, Squads' `fairMoveOf` with `squadsPick`; #1129 merged in), and the pool's rules
  (`decide.ts`). The standard record and its 1 v 1 and crowd conversions were read only by tests and are gone (the review's m5).
- 1 v 1's review level pools quietly, from none or watch (a case in review stays with its person). The crowd's ban level pools as since
  Nov 10. The pool's row (`anticheat_pool`) keeps when they went in, **the mode that pooled them**, a second pooling, the lock and their
  1 v 1 record then. Pool games are deep-checked first and read at the level they had.
- **The lock** (any mode's pooling): 1 v 1 pool games at 2 times the review bars, or a crowd match in the pool at the ban level again (it
  was only a note). A person reviews them for a ban; their own moves are never scored again (their device is still asked to judge and its
  answer dropped: no tell).
- **The release**, by the mode that pooled them: 1 v 1's after the newest 10 *solid* pool games (12+ counted moves, deep-checked) read
  clean together, short ones passed over; the crowd's when the pool tab's "Looks human now" says so (a first pooling). Either puts back
  their 1 v 1 rating, deviation, rank points, peak and streak, in one batch whose every write needs the row (two at once undo it once). A
  second pooling within 90 days, or a pooling with no mode (a person's, evasion's, from a review, before Dec 2), goes to a person.
- Ranked 1 v 1 keeps one queue: pooled tickets meet only the pooled, or a resident after the ticket's own wait, drawn from 2 to 8 s
  (it was a fixed 15 s: a tell on the queue screen's counter). The terms say matchmaking may pair players we suspect of cheating. The pool
  tab and the digest name locked players.
- Rank Protection (#1143) reads `anticheat_events` `undone` (each game a release undid), indexed by player and by opponent.
- Calls: each mode keeps its own bars; the 50 v 50 score stays (the decision notes).

**Tests:** anticheat `adapters.test.ts`, `decide.test.ts` (12); server "the silent pool" (11), the crowd's release in
`fairplay-bosses.test.ts`, its lock in `engine-pool.test.ts`, the pool's pairing in `duel-queue.test.ts`, n2 in
`boss-powers-lobby.test.ts`; e2e `fairplay.spec.ts` on phone and computer (local: 9 passed, 3 skipped by design). The fair play, anticheat and duel suites
(33 files, 592 tests) pass; typecheck clean.

**Checks changed (old → new):**
- `fairplay-duel-detection.test.ts`: detection's case "review" → "pool" (8 checks; "rank held" → `eligibleForRanked` true, the reason read
  from the log's pool line); the two N3 note tests run under `enforcement: "review"`. The lock: a locked player's game asks nobody (`{}`) →
  both devices asked, the locked one's answer dropped; a ban's `confirmed` event → no event, the record kept. "a ban lifted is a `lifted`
  event" → removed with the events, replaced by "two ways out at once". Short games: twelve games, every third short, not released → the
  same, then released with three short ones among the newest ten. The `pooled()` helper pools by 1 v 1's mode.
- `decide.test.ts`: "one record across modes" (`modeOutcome`, `strongest`) → removed with the functions. "short games never count": a short
  newest game blocks → passed over (a new test: released with two short ones). "waits for the deep check": a game with no deep read
  waits → only one the deep check still means to read (`deepWait`); one it gave up on is passed over.
- `adapters.test.ts`: the 1 v 1 adapter's two tests and the crowd's and Squads' read-back as records → removed with the record; the skips
  read with `skipReason`.
- `engine-pool.test.ts` "the level path": the log `pool, note, note, note` → `pool, locked, note, note` (a pool match at the ban level locks).
  Earlier: 1 v 1 to `ranked1v1-default.engine` → one queue with `pool` on the ticket, read again on each ask.
- `duel-queue.test.ts`: the resident after `residentAfterMs` (15 s) → after the ticket's own wait (`residentWaitMs`).
- `account-data.test.ts`: the new tables pinned (with `mode`, `snap_at`). `fairplay-bosses.test.ts`: `poolRelease` also answers `locked`.
- e2e `fairplay.spec.ts`: a pooled search meets a resident after ≥ 15 s → within 2 to 12 s (the draw's range plus the batch). Earlier: the
  cheating account "Status: review" → "Status: pool". No guard test of `docs/rules/eric.md` changed.

**For #1143 (Rank Protection):** its `closePool` change conflicts with this PR's; take this PR's (the same read of the record inside the
batch, and every write needs the row). The `confirmed` and `lifted` events are gone (nothing read them). Its `anticheat_events_user` index
is here too, word for word. A banned pooled player's pool games were against pooled players (made whole by their own release, which
`pooledThen` already skips) or residents: `honest()` lets a resident be paid back, worth a look there.

---
_Generated by [Claude Code](https://claude.ai/code)_
