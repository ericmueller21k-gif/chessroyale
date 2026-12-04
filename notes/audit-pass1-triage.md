# The outside audit, pass 1: triage (Dec 4, 2026)

Checked against main at ec334540 (after #1242, the tower's squad climbs). The brief is `notes/briefs/audit-pass1.md`.

| # | Finding | Verdict | Branch |
|---|---------|---------|--------|
| 1 | Tower party floors and the Hidden Boss's room pay full on the host's word | Real (coins, tokens, levels); crates are a design call | claude/audit-party-pay |
| 2 | The global audit budget runs out and marks honest judges | Real at launch traffic, known and already written up for Eric | none (a tunable: the director's) |
| 3 | engine/server.mjs: startup race, stale queue | Partly real (the stale queue only) | claude/audit-engine-small |
| 4 | Google sign-in after an email sign-up splits the account; merge and attach guards | Real (all three) | claude/audit-accounts |
| 5 | openCases N+1 | Real | claude/audit-server-reads |
| 6 | results reads with no index or LIMIT; publicProfile's counts | Real, grows with use; fixed in part | claude/audit-server-reads |
| 7 | hunchess/eval.ts fixed buffers | Not a problem | none |
| 8 | duelClocks charges the untimed first moves | Real, small | claude/audit-engine-small |
| 9 | Lobby fetch reads the record after awaits | Real, rare | claude/audit-server-reads |

## 1. Tower party floors and the Hidden Boss's room (real)

What the code does today:
- `lobby.ts` `bossCheckers` returns `[]` for any party, so every boss move in a tower party floor or the Hidden Boss's room (phase 1) is
  the host device's alone: `settleBoss` calls `unvouch("a party's battle: …")` at his first move. The comment in `bossServerScored`
  says the same: "Today an online floor is a party room, which has no checker (its host's move alone, unvouched)".
- `lobby-do.ts` `soloPayRoom` returns null for `party.room` and `party.tower`, so `lobbyXpGame` sets no `soloPay`: the grant pays play
  coins (under the solo caps, since `unvouched` makes `cap: "solo"`) and pays the levels it reaches at once, and `writeResult` drops a
  boss token (`!soloPayRoom(rec)`).
- `writeTowerEnds` → `tower.ts` `partyFloorWrite` pays a crate on floors 25, 50, 75 and 99 to a party copy, with no look at `unvouched`,
  and writes the squad best and the Stranger's unlock.

This was a known gap, not an oversight: `docs/decisions/2026-12-03-solo-pays-little.md` exempted both rooms because "our server will
play their bosses (PR 3)", and its "What's left" paragraph says they keep today's rule until then. PR 3 isn't built (no `SERVER_BOSS`
in settings), so today a modified host with a second account farms coins and tokens on every floor, which is the same farm the Dec 3
decision closed for Boss Battle parties.

The fix (claude/audit-party-pay): `soloPayRoom` answers "party" for a tower party floor and "room" for the Hidden Boss's room, until
the server plays their bosses. No coins, no boss token, and the levels wait, as for a Boss Battle party. The room gets its own
strip line, which doesn't name him ("This boss fight doesn't earn coins."), since the four players can be strangers.

What I left alone, and why:
- **The crates (a design call: the director or Eric).** Every party floor is unvouched today, so gating the crates on a checked run
  means no tower party crates at all until PR 3. They're 4 crates an account, once ever (`towerCrateKey`), with no way to move items
  between accounts, so a cheat gets at most their own 4 crates without earning them: bounded, not a farm. And #1242's note says Eric is
  already being asked whether party crates stay within reach. Options:
  - (a) keep them as they are until PR 3 (my pick: bounded, and honest squads keep them);
  - (b) gate them on `!rec.unvouched` (none at all until PR 3);
  - (c) pay them only to a copy whose floors were all won with at least two accounts seated that aren't the host's (blocks a lone
    farmer with one alt only if the alt can't sit; weak, not recommended).
- **The leaderboard.** There's no tower leaderboard. The squad best shows on the profile, hidden for a boss-flagged player, and rests on
  the host's word as the solo best rests on the device's. No change.
- **The Stranger's unlock.** A solo floor unlocks him on the device's word already (`tower.ts` header), so a party floor is no weaker.
- **The boss results guard.** `bossCounts` weighs only Boss alone and solo tower floors because a party's result isn't one player's (a
  weak host with a strong friend would flag the host). No cheap rule fixes that without the others' strengths. With coins and tokens
  gone, what's left for a farmer (XP under the solo caps, quests, 4 crates, a best) is what a device game already gets, so I left it.

## 2. The global audit budget (real at launch traffic; known; a tunable)

Numbers from settings: `ENGINE_DAILY_SEARCHES` defaults to 3,000 (an env var, `engine.ts`), and `ENGINE_SERVER.auditShare` 1/3 gives
the judges' checks 1,000 a day. `JUDGES.auditShare` 0.2 audits a fifth of settled jobs; with `pairAudits` 2 a big public 50 v 50 makes
14 to 36 audits, a small lobby up to one a round (about 80). So 1,000 checks last about 28 to 70 big matches, or about 12 small ones.
After that `checksSpent` fails every audit closed: `JUDGES.uncheckedJobs` 2 benches a device, and per
`docs/decisions/2026-12-03-judges-delta2-fixes.md` a spent day pays about three quarters of a 30-phone lobby's players, two fifths of a
60-phone lobby's and all of a small lobby's as a solo game, unranked. That note already put this to Eric as a budget call: each 1,000
more audits a day is about 30 cents a day (about $9 a month at 0.03 cents a 2M-node search).

Pre-launch, with Eric alone on main, it doesn't bite. Before launch the director should size `ENGINE_DAILY_SEARCHES` to expected
traffic (for example 30,000 a day: about $9 a day at full use, $270 a month) or decide that a spent day stops auditing rather than
failing closed. Both are the director's or Eric's calls, so there's no branch.

## 3. engine/server.mjs (partly real)

- **The startup race: not a problem.** The listen callback writes `uci`, the three `setoption` lines and `isready` to Stockfish's stdin
  synchronously, and Node emits `listening` on a next tick, before any connection is read. Stockfish reads stdin in order, so every
  search runs after `UCI_ShowWDL` is set. A request that arrives during startup does replace the startup's `readyok` listener, which only
  means "engine server ready on 8080" is never logged.
- **The stale queue: real under load.** `containerScore` races the fetch against a timer and never aborts it, so the container still
  searches a request whose caller gave up (12 to 20 s), and every request behind it waits that long too. In a burst that turns a short
  delay into timeouts, and each timeout rests a lobby's server checks for `JUDGES.serverRestMs` (5 minutes). The fix: the Worker sends its
  deadline (`within`), and the container answers 503 without searching once a request has waited past it.

## 4. Accounts (real, all three)

- **Google after an email sign-up.** `signInTo` looks up `google_sub` only. Signed up by email code, then signing in with Google (same
  verified Gmail) from a signed-out device makes a second account, and `adoptGoogleEmail` silently finds the address taken. The
  restored refund and chargeback counts are keyed by email, so the second account starts clean. Fix: a Google identity new to us whose
  verified email belongs to an account with no Google id signs in to that account and links it, when you're signed out or a guest. A
  verified Google email proves the same mailbox the email code does, so it opens nothing new. Signed in, adding Google still attaches to
  the account you're on, as before.
- **The guest merge.** The batch deletes `current` without checking it's still a guest. Two tabs: one signs the guest up by email while
  the other's Google callback (which read `current` as a guest) merges it into another account and deletes it. Fix: a guard first in the
  batch (the purge's meta trick) fails it unless `current` is still a guest; on failure, the sign-in runs once more with `current` read
  fresh.
- **The attach.** `UPDATE users SET col = ? WHERE id = ?` has no `AND col IS NULL`, so two tabs adding two different Google accounts (or
  emails) leave the second, and the first silently stops signing in. Fix: the same guard and `AND col IS NULL`, with the same retry.

## 5. openCases (real)

`admin.ts` `openCases` reads up to 500 cases, then four `sql.first` each: up to 2,001 queries, past D1's 1,000 a request at about 250
cases, and the reviewer's run calls it too. Fix: the four reads as correlated subqueries in the one query (reports, fair-play matches
and appeals are all indexed by user).

## 6. Results reads (real, grows with use; fixed in part)

- `live.ts` `gamesPlayed` (every 5 minutes) filters `results` by `played_at` alone; the only results indexes lead with `user_id` or
  `lobby`, so it scans the whole table each time. Fix: `results (played_at)`.
- `profile` (every GET /api/me) and `publicProfile` read every results row of the account. Fix for `profile`: the stats as one GROUP BY,
  the rating and the 10 recent rows each with a LIMIT. `publicProfile` needs its rows for more stats (raids, bosses beaten, rating
  history), so it keeps them; its two counts over rated users use `users_rating`. A 60 s cache of the total is a follow-up if profiles
  get heavy.

## 7. hunchess/eval.ts buffers (not a problem)

Auto chess allows at most 8 pawns a side (`AUTOCHESS.maxPawns`, enforced by `army.ts` `legalCounts`) and at most 10 pieces a side
(`levels.max`), and a pawn never promotes in a fight. So a board holds at most 16 pawns and 20 other pieces, inside `Int32Array(16)` and
`Int32Array(32)`. Auto chess runs on the device against bots; no army comes from another player.

## 8. duelClocks (real, small)

`duel/rules.ts` starts the clocks after Black's first move (`clocksRun`: two moves made), so plies 0 and 1 cost no time and earn no
increment. `duelClocks` charges both and adds the increment, so from ply 2 each side's clock reads low by its first move's time less the
increment (up to 30 s). Timing only reads moves from ply 16 with a calm clock, so the error drops a few calm moves near the threshold.
Fix: plies 0 and 1 leave the clocks alone, and the clamp at 0 comes before the increment, as in the rules.

## 9. Lobby fetch (real, rare)

`lobby-do.ts` `fetch` checks `this.record`, awaits `accountOf` (D1), accepts the socket, awaits `withSecrets` and `banCheck`, then reads
`this.record.accounts`. A close in between (`close` sets `this.record = null`) throws a TypeError after the socket was accepted. Fix:
every await first, then check the record again (404 if it's gone), then accept the socket.

## Branches pushed (Dec 4, about 16:00 UTC)

Each from main at ec334540, with its PR body in `notes/pr-body-audit-<name>.md`. All four are full lane (money, fair play, sign-in or
stored data). Each new test fails on main and passes on its branch.

| Branch | Head | Run here |
|--------|------|----------|
| claude/audit-party-pay | 6ad71b8a | typecheck; core and server units (2,954); e2e tower-party.spec (phone) |
| claude/audit-accounts | 374f6bab | typecheck; server units (2,419) |
| claude/audit-server-reads | 50df5396 | typecheck; server units (2,415) |
| claude/audit-engine-small | f9b48b4b | typecheck; server and anticheat units (2,545) |

For the director:
- **Finding 1's crates** (the options above): kept for now; holding them until a run is checked pays none at all today.
- **Finding 2's budget:** size `ENGINE_DAILY_SEARCHES` before launch, or decide that a spent day stops auditing instead of failing
  closed. Eric's or the director's call; no branch.
- **The engine container** needs a redeploy for finding 3's half (the Worker's `within` is harmless to an old container).
- The accounts branch and the server-reads branch both touch `accounts.ts` in different functions; whichever merges second may need a
  plain merge of main first.
