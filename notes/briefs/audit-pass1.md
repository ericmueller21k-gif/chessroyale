# Brief: the outside audit, pass 1 (Dec 4): check each finding, fix the real ones

Eric passed along an outside audit ("neon") of main at af8da7c9, with: "not sure if the audit so far is helpful just passing it along
tho, do nothing with it if nothing makes sense". So: every finding is a claim to check against the code first. Fix what is real and in
proportion; for the rest, write one line saying why it is not a problem. Full lane for anything touching money, fair play, sign-in or
stored data (full-e2e label, independent review). Opus, xhigh. One PR per area if they split cleanly (fair play and pay; accounts;
engine server; admin and D1 reads; the small engine and anticheat fixes).

The director's spot checks on main (Dec 4):
- 1 is real as described in the code: `lobby.ts` `bossCheckers` returns [] for any party, and `lobby-do.ts` `soloPayRoom` returns null
  for `party.room` and `party.tower`, so those rooms pay full. What's unknown is whether a server-played boss or another guard covers
  them (read the comments around `soloPayRoom`, the tower crates and the hidden room first). Note #1242 (squad climbs) is about to merge
  and changes tower pay: work on top of it.
- 5 is real: `admin.ts` `openCases` runs four `sql.first` per row with LIMIT 500 (D1 allows 1,000 queries per invocation on paid).
- 7: `hunchess/eval.ts` has `pawnSq = new Int32Array(16)` and `pieceSq = new Int32Array(32)`. Real only if an Auto chess board can
  hold more than 16 pawns or 32 pieces: check the shop's limits. The fix is cheap either way (size 64).
- 6: no index on `results (played_at)` alone; check the query plans before adding one.

## The findings, as the auditor wrote them (shortened)
1. Critical. Battle Tower party floors and the Hidden Boss room phase 1 are unchecked: `bossCheckers` returns [] for a party; `noteFair`
   skips party moves; `boss-guard.ts` `bossCounts` weighs only "alone" and "tower"; `soloPayRoom` exempts room and tower parties, so
   they drop boss tokens, pay coins and XP, and `writeTowerEnds` pays the crates at floors 25, 50, 75 and 99 and unlocks the Stranger
   without checking `rec.unvouched`. A modified host plus an alt could farm all of it. Suggested: SOLO_PAY for these rooms until the
   server plays their boss, crates and the leaderboard gated on !unvouched, a boss-guard rule for repeated unchecked party runs.
2. High. The global audit budget (ENGINE_DAILY_SEARCHES 3,000, auditShare 1/3, so 1,000 a day) runs out after about 30 to 60 public
   matches; then `checksSpent` marks honest judges unaudited, benches them after JUDGES.uncheckedJobs, lobbies fall to one host and
   `unvouch` makes whole matches unranked and solo-capped; `useAlone` scores a board on one judge. Suggested: size the cap to launch
   traffic, and never bench or strip honest players because the global budget is spent.
3. High. `engine/server.mjs`: it listens before Stockfish is ready, and `until()` keeps one global listener, so the first request
   after a cold start can overwrite startup's listener and search before UCI_ShowWDL is set (moves: []). `serial()` runs requests
   whose callers already timed out (12 s), starving live ones and triggering 5-minute rests. Suggested: initialize before listen; skip
   destroyed requests; cap the queue with a 503.
4. High. `accounts.ts`: a player who signed up by email code and later signs in with Google (same verified Gmail) from a signed-out
   device gets a second account (lookup by google_sub only; `adoptGoogleEmail` silently fails, email NULL), which also sidesteps the
   email-keyed payment counts. The guest-merge batch doesn't check `current` is still a guest (two tabs can delete a just-registered
   account), and the attach UPDATE has no `AND col IS NULL`. Suggested: link a verified Google email to the existing account; guard the
   merge and the attach.
5. High. `admin.ts` `openCases`: N+1 queries (four per case, LIMIT 500) passes D1's per-invocation limit past about 250 cases and is
   slow well before. Suggested: CTEs as in `poolPlayers`.
6. Medium. No index on `results (played_at)` for `live.ts` `gamesPlayed` (every 5 minutes); `profile` (every /api/me) and
   `publicProfile` read every results row of an account with no LIMIT; `publicProfile` counts all rated users on every view.
   Suggested: the index, SQL aggregates with LIMITs, a 60 s cache of the rating histogram.
7. Medium. `hunchess/eval.ts`: fixed Int32Array(16) for pawns; past 16 pawns writes drop, reads are undefined, and guardW/guardB
   scratch stays poisoned for later evaluations. Suggested: size 64.
8. Medium. `anticheat/duel-fairplay.ts` `duelClocks` charges time and adds the increment on plies 0 and 1 and doesn't clamp at 0,
   unlike `duel/rules.ts` (clocks start at ply 2, clamp before the increment), so the timing signal is off by the first moves' time.
9. Medium. `lobby-do.ts` `fetch` checks `this.record`, then awaits accountOf, withSecrets and banCheck, then reads `this.record.*`
   without re-checking; a lobby closing meanwhile throws a 500 after `acceptWebSocket`. Suggested: re-check after the awaits; accept the
   socket last.

Pass 2 (server files the auditor couldn't read in pass 1) is coming as bundles `pass2-*` on `audit-code-only`; its findings get the
same treatment in their own brief.
