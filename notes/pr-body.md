## HunChess AntiCheat: one block for every PvP mode, with the silent pool

Eric, Dec 2: "consolidate all the anti cheating into a singular block"; "putting them in a silent cheater only pool until more games are
played to confirm or auto release"; "7-10 is fine". Brief: `notes/briefs/anticheat-unify.md`; the review's fixes:
`notes/briefs/anticheat-unify-fixes.md`; the delta review's: `notes/briefs/anticheat-unify-delta-fixes.md` (below, "Delta review").
**Full lane** (fair play, matchmaking, stored data): two new D1 tables.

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
  clean together, short ones passed over, read from every pool game since the pooling; the crowd's when "Looks human now" says so of
  their first 20 pool matches, one look (a first pooling). Either puts back
  their 1 v 1 rating, deviation, rank points, peak and streak, in one batch whose every write needs the row (two at once undo it once). A
  second pooling within 90 days, or a pooling with no mode (a person's, evasion's, from a review, before Dec 2), goes to a person.
- Ranked 1 v 1 keeps one queue: pooled tickets meet only the pooled or a resident in range, at once, as a resident takes anyone's
  ticket (no wait: the delta review's D3). The terms say matchmaking may pair players we suspect of cheating. The pool tab and the digest
  name locked players, and the tab shows who releases each one ("Pooled by").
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

## Delta review

The delta review (`review.md` on `review/anticheat-unify-delta`) and the director's calls (`notes/briefs/anticheat-unify-delta-fixes.md`).
Each fix has a test that fails without it (revert-probed).

- **D1: 1 v 1's release reads every pool game since the pooling.** `poolAct` has no 30-day cut, and the ten solid games are read together
  however old (an old engine game among them still keeps them in); the lock keeps 1 v 1's 30 days. A player who plays less than about a
  ranked game a day now gets out (10 solid games four days apart release).
- **D2: the crowd's automatic release looks once.** `FAIRPLAY_RELEASE` rerun on GitHub's runners with the server's rule (batch run
  46866553672: 1,000 a kind, 60 matches, the lock after each, one kind a runner). A look after every match freed **465 and 554 per 1,000**
  of the part-time engine users (20 to 40% of moves, a 1500 and a 1900 player) within 60 matches; **one look** at their first 20 pool
  matches, as the sim measured before, frees **87 and 91** (the old report: 76 and 124). Every other engine kind: 0 either way (full
  engine and Eddie-like all locked; hard positions only 996 locked; mistake-only 230 and blended 165 locked, the rest kept for a person).
  Honest players and Maia's strong people: 330 to 886 per 1,000 out at the one look (every match: 932 to 1,000 by 60); the rest wait for
  a person, and kept in, 6 per 1,000 of Maia 2600 (likeliest move) and 1 of Honest 2700 were locked within 60 matches (a person reviews
  them). So `crowdPoolAct` reads `looksHuman` over the first `release.lookAt` (20) pool matches, a fixed set. `reports/fairplay-release.md`;
  the stale "nothing releases anyone by itself" fixed.
- **D3 (the director's call): no wait.** A resident in range takes a pooled ticket as it would anyone's; two pooled players in line meet
  as any two do. `residentAfterMs` and the ticket-id hash (`residentWaitMs`) are gone: any wait was slower than ranked's 0 s median, and the
  hash was public.
- **D4:** `acceptJudging` reads the lock before `fair_at`: a locked player's device always hears "not settled", as a game still open
  answers (a game between two locked players settles at once).
- **D5:** a case in review pools with no mode through both the level path (`actOn`) and the new-account rule (`poolNewAccount`).
- **D6:** the pool tab's "Pooled by" column (1 v 1 or the crowd, released on its own, or a person) and `mode` in its JSON.
- Decision notes: `2026-12-02-anticheat-release-reads-all.md`, `-crowd-one-look.md`, `-pool-no-wait.md`. Area pages: `fairplay.md`,
  `matchmaking.md`.

**Tests (delta):** typecheck clean; anticheat (99) and server and core (152 files, 2,341 tests) pass locally. New: `decide.test.ts` D1;
`fairplay-duel-detection.test.ts` D1 (ten solid games four days apart) and D4; `engine-pool.test.ts` D5; `fairplay-bosses.test.ts` D2
(later clean matches never free a player their first 20 didn't); `duel-queue.test.ts` D3. e2e not run locally (CI's run).

**Checks changed (old → new), delta review:**
- `duel-queue.test.ts`: "a pooled player meets only the pooled; after their ticket's wait…, a resident" (the honest player took the
  resident while the pooled one waited) → "meets only the pooled or a resident" (pooled and honest never paired; two pooled meet each other,
  two honest each other). "a pooled ticket's wait for a resident is drawn per ticket" → removed with `residentWaitMs`; new: "a resident in
  range takes a pooled ticket at once".
- e2e `fairplay.spec.ts`: a lone pooled search meets a resident within 2 to 12 s → within 4 s; the test's title says "at once".
- `fairplay-bosses.test.ts` "the crowd's own pooling is released on its own…": 10 matches a day apart, released with "(10 pooled
  matches)" → `release.lookAt` (20) matches an hour apart, "(their first 20 pooled matches)"; the second pooling the same.
- `engine-pool.test.ts` "the Engine pool list": + the "Pooled by" column and `mode: "crowd"` in the row and the JSON.
- No guard test of `docs/rules/eric.md` changed.

**For #1143:** the delta review's section on #1143 (drop `pooledThen` from the crowd's `listOwed`, keep it for 1 v 1; the merge
conflicts) is #1143's to do.

## Delta 2

The delta 2 review (`review.md` on `review/anticheat-unify-delta2`) and the brief (`notes/briefs/anticheat-unify-delta2-fixes.md`). Each fix
has the review's probe as a test that fails without it (revert-probed; m1's two halves apart).

- **P1: every crowd match of a pooled player is queued for the deep re-check** (`recordFairPlay`: `|| c?.status === "pool"`), quiet ones
  too. Before, quiet matches stopped being queued once the pooling's matches left the level's 10-match window (pool match 10 on), so the
  one look's 20 were never all deep-checked and no honest player was released. The extra searches come out of the day's budget
  (`deep.dailySearches`); pooled players are checked off-peak, after reviews.
- **m1: the one look waits until every one of the first 20 is deep-checked.** Then it runs the lock over them as the sim did
  (`playerLevel` over the first m at the m-th match's time, for each m), then `looksHuman`. Before, it waited only for the ten it reads,
  so a ban-bar match among the first ten that was deep-checked late (the deep check goes newest first) never counted.
- **n1: "Pooled by"** says "a person releases them" for a crowd row past its one look (`looked` in the row and the JSON) or pooled again.
  The helper's call: it says the same for a locked row and for 1 v 1's second pooling, since neither is released on its own.
- Open items on `fairplay.md`: the one look applies only to crowd poolings that skip a review (D5); with residents at 600 to 2,200, a
  pooled player far above that waits while the range widens (D3). Decision note: `2026-12-02-anticheat-delta2-fixes.md`.

**Tests (delta 2):** typecheck clean; anticheat (5 files, 99 tests) and the touched server suites (11 files, 213 tests: `fairplay-bosses`,
`engine-pool`, `fairplay-admin`, `fairplay`, `fairplay-deep`, `fairplay-lobby`, `review-b2`, `residents`, `fairplay-duel-detection`,
`squads-fairplay`, `duel-queue`) pass locally. New: `engine-pool.test.ts` P1 (pooled by two engine matches, then 20 quiet ones: all 20
queued; without the fix, pool matches 10 to 20 weren't); `fairplay-bosses.test.ts` m1 (the newest ten deep-checked: still pooled, where
the old code released them; the 4th at the ban bar, found after ten more matches: locked, where without the lock over the first ones they
stayed pooled and unlocked) and n1 (the pool tab's rows before the look, past it and pooled again). e2e not run locally (CI's run).

**Checks changed (old → new), delta 2:** none changed or removed; the three above are new. No guard test of `docs/rules/eric.md` changed.

**For #1143:** the delta 2 review's section on #1143 is #1143's to do: a pooled new account meets a resident at once while an honest one
waits `crossAfterMs`, and `rank-protection.ts` should stop saying "often an honest player released later". Merge #1139 into #1143 again
after this round.

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
https://claude.ai/code/session_01JuCWRtJH2mZwVp6rCnB27J

---
_Generated by [Claude Code](https://claude.ai/code)_
