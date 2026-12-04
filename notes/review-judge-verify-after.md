# Review: #1249, claude/judge-verify-after (500d6a53)

**Verdict: merge.** The switch is correct: only audits drawn, refused or owed on a spent day, and answers used alone on a spent day, go
to the queue, and every other failure fails closed as before. The replay means exactly what the live audit would have, and I found no
path that marks, benches or pays anyone as solo because the budget ran out. Nothing blocks the merge. **V1 must land before launch:**
if replays stop, every spent-day check expires and strikes no one, and nothing tells anyone. It's a small, separate light PR. V2 to V7
are a follow-up option and nits. My recommendations on the four open calls and on `soloBlame` are at the end (60 now, then measure).

Independent review, full lane (fair play, stored data, the residents' host, the engine). I read the diff before the design and the
decision note, then checked them against what I found. The branch merges cleanly with main 96b29639 (main moved only by #1251, tower).

## What I ran

- `npm run typecheck` (every package and e2e): clean.
- `npx vitest run packages/server packages/core`: 178 files, 2,986 tests, all pass (the PR body's number).
- The Stockfish release `engine/Dockerfile` names, downloaded here: SHA-256 `09e95322…1987d`, exactly `STOCKFISH_SHA256` in
  `scripts/residents/replay.ts`. The tar holds `stockfish/stockfish-ubuntu-x86-64-avx2`, the member the loop unpacks.
- The parity script, small: `record 20 1`, then `score native native-a` and `score native native-b shuffled` (each its own
  `engine/server.mjs` process on that binary; B in another order with an unrelated search before each). Then a scratch comparison of my
  own (not pushed):
  - A against B: **20 of 20 jobs identical**.
  - The Worker's own `replaySearches(moves, serveNodes(1))` against the script's recorded groups and node counts: 20 of 20 the same,
    so what `GET /replay` hands the host is what `serverJudgeAt` sends live.
  - Honest device against native 17.1 (`distanceFrom`): median about 8, max 31.8 points, in line with the report's 300.
  - The raw files were deleted afterwards (gitignored anyway); the PR checkout is untouched.
- No e2e, no sims (the brief's budget).

## 1. The switch (lobby.ts)

- **What goes to the queue** (`verifyAfter`, lobby.ts:4379), each only with `checksSpent` and a `LobbyIO.replay` hook:
  - an audit drawn (`accept`, 4318);
  - an audit refused for the budget (`audited`, where `spent = !moves && !rejected && checksSpent`);
  - an owed audit refused (`owedScored`), the owed audits not being asked when the checks run out (`spend`, 4396), and those still owed
    at the end (`owedAtEnd`, 4474);
  - an answer used alone (`useAlone`, as `lone`, against the answering device alone).
- **What still fails closed:**
  - a rest (no answer, not spent): owed, as before;
  - the container's 400: `rejected` keeps `spent` false, so `unaudit`;
  - an answer no verdict can be built from (`moves` set): `unaudit`;
  - a dispute with no verdict (`fallback`, 4678): `unaudit` of both judges and the referee;
  - owed audits at the match's end after a rest with the checks not spent;
  - `owedMissed` after `owedTries`;
  - and everything when there's no hook (no D1).
- One case changes that the brief's list doesn't name, and it's right. An audit sent before the checks ran out that then times out
  after another check was refused (so `checksSpent` is already set) used to fail closed with the "spent" reason. Now it's replayed.
  It couldn't have been made live anyway: owed, it would have been refused after the rest.
- **The job settles exactly as an unaudited one would:**
  - In `accept`, a spent day's drawn audit falls through to `settleBoard(t, board, how)`, the same call an undrawn job makes.
  - In `audited`, a refusal comes back at once (`waited` false), so it goes to `settleBoard` too.
  - In `useAlone`, the `accept(…, "single")` after it is unchanged (`plainOf` while `judgeServerOn`), as before the PR.
- **Nobody is benched or unchecked for the budget.** `owe` → `uncheck(+1)` is balanced by `uncheck(-1)` in each of `spend`,
  `owedScored` (refused) and `owedAtEnd`. The PR's test shows `{u1: 0, u2: 0}` after the spend, and the pair judging again. `accept` and
  `audited` on a spent day never uncheck.
- **Ordering:** `serverScored` calls `spend()` before it routes the refusal to `owedScored` or `audited`. An owed audit out when the
  checks ran out (`o.at` set) is skipped by `spend` and replayed by its own refusal, so it's never queued twice. An owed audit timed out
  by `owedMissed` and then moved by `spend` drops its late real answer harmlessly: `owed[id]` is gone, and the task isn't in `scoring`.
- **The request is the live one.** The moves are `auditMoves` (an audit), `o.moves` (owed) or the lone ask's own expression (a lone
  answer). `nodes` is `serveNodes(tasks || 1)`, as `askServer` → `serve` computes it. The board is the one that scored the job (`agreed`;
  `lookTrusted(board, [])` for a lone answer, as `loneScored` blames it).
- **The match id** `${code}:${createdAt}` is the one `writeResult` uses for live strikes (`since = rec.createdAt`).

## 2. The queue and the replay (judge-replays.ts)

- **Rows:** `ON CONFLICT (id) DO NOTHING`, so a lobby sending a check twice changes nothing. The JSON round trip of `JudgeJob` and
  `JudgedBoard` is safe: they're plain JSON, already sent to devices.
- **The 24 hours:**
  - `replayList` never lists a row past the keep;
  - `replayVerdict` deletes one past the keep with a 409 and strikes no one;
  - `purgeReplays` runs on the 15-minute schedule (index.ts) and counts `replayExpired`;
  - a row already gone is a 409.
- **Strikes:** an audit's accounts are both judges'; a lone answer's is the answering device's alone. The strikes are written first and
  the row deleted after (500d6a53). `recordJudgeStrikes` dedupes on (user, reason), and the reason carries `off.toFixed(1)` from a
  deterministic engine. So a write that fails, then is listed again after 10 minutes and replayed, writes no second note.
- **The host answering twice in a row:** the first answer deletes the row, the second gets a 409. Two answers at once is V7.
- **A deleted account:** `deleteAccount`'s fair-play erase drops the account from `accounts` (json_each), in both of its branches. Idle
  guests go through `deleteAccount` too. `replayVerdict` also skips an account with no `users` row. Residents and banned accounts are
  never struck (`raiseCase`).
- **The merge and the verdict** are the lobby's own code: `mergeGroups` on the first group's anchor, as `serverJudgeAt`, and for one
  group the same numbers as `serverScoreAt`'s plain answer.

## 3. The residents' host (scripts/residents/replay.ts)

- **Stockfish:** the URL is the Dockerfile's (a test holds them equal), the SHA-256 is verified (above), and the tar is checked before it's
  unpacked. The binary goes to `~/.cache/hunchess/`, outside `$HOME/hc`, so start.sh's `git clean` doesn't fetch it again on every
  deploy. It is fetched again after a container restart, which is fine.
- **The engine server:** `engine/server.mjs` runs with Threads 1, Hash 128 and `ucinewgame` per request (deterministic, as the parity
  shows). It's spawned through `nice -n 10`, so the engine server and its Stockfish child both run at nice 10. The child's environment
  is only `PATH`, `STOCKFISH` and `ENGINE_PORT`, so the Access secret never reaches it. The node:22-bookworm image has `nice` and `tar`.
- **Who can strike:** an admin session can GET but never POST (405). POST is open to the residents' Access token, the test-accounts token
  and the e2e header, the same three as `/judge`, `/human` and `/deep`, with the Worker checking the JWT itself.
  - The host never names who's struck: the accounts come from the row the lobby wrote, and the Worker builds the verdict. Answers
    must be one list a search, of the listed moves, with expected scores from 0 to 1.
  - What the host can do is lie about the numbers for a row's own accounts. That's a watch note, the same trust as the engine
    container's.
  - No player can reach the route.
- **The route is reachable:** `/api/admin/residents/replay` is in `RESIDENT_ROUTES`, and the residents test (the one from the /deep bug)
  finds the path in replay.ts by itself and expects its GET to answer 200. `accounts-audit.test.ts` covers the stale-admin refusal.

## 4. The table and account data

- **Created by the schema fingerprint:** `SCHEMA_VERSION` hashes `SCHEMA`, so the new `CREATE TABLE IF NOT EXISTS` runs on the next
  `ensureSchema` with no manual step. The `created_at` index serves both the list and the purge.
- **The pinned columns** (`account-data.test.ts`): `judge_replays` is added, with the table in the fair-play store's `tables`, so the
  coverage test holds.
- **Export:** nothing in the download, consistent with the fair-play store's rule (detection records are left out and a person answers
  a request for them, as the privacy policy says).
- **Delete:** covered above, with the PR's test showing the row's other data doesn't name the account.
- **Privacy:** a position, two devices' numbers and account ids, kept at most a day, inside the privacy page's fair-play wording. No page
  change is needed.

## Findings

**V1 (should; before launch). Nothing tells anyone when replays stop, and every check then expires striking no one.**
- **Where:** `packages/server/src/alerts.ts:379` (the digest reads no replay numbers); `judge-replays.ts` (`purgeReplays`, `replayQueue`).
- **What a stall looks like today:** no alert, and no digest line. The signs are only:
  - `replays` in the `GET /api/admin/residents` JSON;
  - the counters `judges.replayExpired` and `replayLost` on the ops page;
  - `replay-engine` errors in the host's heartbeat.
- **The scenario:** any of these stalls the loop, and every spent-day check is then dropped after 24 hours:
  - the release download fails or its SHA changes, which retries every 15 minutes forever;
  - `PAUSE_RESIDENTS` is on, so the POSTs get 503;
  - the host is down;
  - the host is full. ops.md has the 1 v 1 deep check needing about one vCPU by 500 daily players, and the replays, at nice 10, are
    what starves first.
- **Who it affects:** the PR turns a spent day's fail-closed, which players saw, into fail-open, which nobody sees. Rings' lies stand
  that day, and with no replays nothing reaches anyone's record.
- **Precedent:** the 1 v 1 deep check on this same host never ran in production, and nobody saw it until the Dec 4 audit (pass 2a,
  finding 1).
- **Fix (small, light lane):**
  - a morning-digest line: "Judges' replays: N waiting, the oldest X h, M dropped unreplayed in 24 h";
  - a page when any check expires unreplayed, or the oldest waits more than about 12 hours;
  - one line in ops.md: `PAUSE_RESIDENTS` pauses the replays too, so checks expire after a day.

**V2 (follow-up option, the director's call; not a defect). On a spent day a ring keeps judging together all match.**
- **Where:** `lobby.ts:4379` (`verifyAfter`) and the draw (`judgeDevices`, the `apart` rule).
- **Before:** a ring pair's drawn audit failed closed and counted against `uncheckedJobs`, so its accounts were out after two.
- **Now:** every pair job from the second on (`pairAudits`) goes to the queue and its lie scores, all match. With k ring accounts among
  10 people judging, a crowd match's one job a round is a ring pair's C(k,2)/45 of the time: about 11 rounds of 80 at k = 4, against
  perhaps 6 to 8 lies standing before (the accounts were out after two drawn jobs each).
- **Already accepted:** the design's section 7 accepts this, and the brief's call ("a strike … and nothing else") rules out benching.
- **A cheap bound that marks and benches nobody:** once a pair of accounts has a check queued this match, keep it apart (never drawn
  together again while others can judge). That stops the repeats `pairAudits` exists for, and leaves only each pair's first job.
  Honest players lose nothing but pairing variety. I'd do it with 8.2 and 8.3 below.

**V3 (minor). One check the host can't search restarts its engine every 10 minutes and holds back the checks listed with it.**
- **Where:** `scripts/residents/replay.ts:76-81`.
- **The cause:** any search error, including the local engine server's permanent 400 (a FEN its regex refuses, more than 8 moves), goes
  to `engine.reset()` and `break`. The Worker side is `judge-replays.ts:113`: a group answered with an empty list is a 400 there, not
  `replayEmpty`.
- **The scenario:** such a check, being the oldest, is listed first every 10 minutes for 24 hours. Each time it kills a healthy engine,
  ends the pass, and leaves the 9 checks listed with it marked taken. They are listed again behind it 10 minutes later, so they wait
  until it expires, near their own expiry.
- **Likelihood:** low. The Oct 15 decision says no game makes a FEN Stockfish refuses.
- **Fix:**
  - on a 400 from the local engine, `continue` to the next check without a reset;
  - Worker-side, don't queue a position `stockfishRefuses` flags (live, `containerScore` would have marked it rejected);
  - treat an empty group answer like `replayEmpty` (delete, no strike).
  - A SHA mismatch also downloads 80 MB every 15 minutes forever; a longer back-off after a mismatch would do.

**V4 (nit). `verifyAfter` returns true, and counts `replayQueued`, when no judge has an account.**
- **Where:** `lobby.ts:4381-4389`.
- **What happens:** nothing is queued and nobody is marked. Before, the job failed closed and counted toward `uncheckedJobs`.
- **Likelihood:** in a public match every human has an account (crowd guests have guest accounts), so this is only the edge where the
  account lookup failed at join.
- **Fix:** return false when `accounts` is empty (fail closed as before), or count it apart. The design's "nothing else changes for it"
  then holds.

**V5 (nit). `GET /api/admin/residents/replay` from an admin session marks up to 10 checks taken.**
- **Where:** `residents.ts:423`.
- **The effect:** an admin looking at the list delays those checks 10 minutes.
- **Fix:** mark them taken only for the program (`!who.startsWith("admin:")`).

**V6 (nit). A size in a comment doesn't match the measurement.**
- **Where:** `packages/core/src/settings.ts:5194`.
- **What:** `JUDGE_REPLAY.keepHours`'s comment says "about 2 KB each". The design, the decision note and the PR body measured 3.3 KB.

**V7 (nit, leave it). Two residents' programs at once can list the same rows.**
- **Why it can happen:** `replayList`'s SELECT then UPDATE isn't atomic.
- **The effect:** both post. `recordJudgeStrikes`'s check-then-insert can then write the same note twice.
- **Why leave it:** only during the two-programs incident the heartbeat already names.

## The open calls (design section 8)

1. **`soloBlame` against native 17.1:** raise it to 60 now, then measure properly. The reasoning is in the next section.
2. **Disputes with no verdict when the match pool is spent: yes, as a follow-up (full lane).**
   - **The harm** is the one this PR removes for audits: the honest judge and the third device are paid as a solo game because a pool ran
     out.
   - **It's also a lever:** a cheater who disagrees on purpose on such a day costs its honest partner and the referee their pay.
   - **It's likely less rare than the design assumes.** Verdicts share the match pool (2,000 a day) with the close-call re-checks of
     every round (`serverRecheck`, the "match" pool). At 200 matches of 80 rounds a day that pool can run out early on a busy day: read
     `engine_usage` once there's traffic.
   - **It depends on honest disputes:** honest disputes are near zero only if real ARM phones match x86 exactly, which
     `judge-determinism.md` says is untested.
   - **The replay:** kind `verdict`, both boards, blamed with `blameJudge(…, blameMargin, soloBlame)` as the live verdict does. The
     fallback's numbers stand as today, and only the further judge is struck.
3. **Owed audits unmade at the match's end after a rest: yes, in the same follow-up.**
   - The host is its own container, so an engine-server outage doesn't stop it, and "an outage is ours, never the players'" is the same
     principle.
   - Replay at the match's end and after `owedTries`, but keep the in-match `uncheckedJobs` limit during the rest (it marks nobody's
     pay; it's the ring protection while the server is out).
   - Keep the container's 400 failing closed: a replay can't search it either.
4. **The host's size:** decide from V1's numbers.
   - Move to standard-3 (the ops.md plan for the deep check) at the first sign of either: checks expiring unreplayed, or the oldest
     waiting past about 6 hours at the morning digest two days running.
   - Because the replays run at nice 10, a full host shows up first as expired replays, never as slow residents. Without V1 nobody would
     see it.

## The 50-point line (`JUDGES.soloBlame`): raise it to 60 now, then measure properly

**What the line decides.**
- On a live audit, the job is scored on the server's numbers whatever the distance, so the line decides only who gets a strike.
- On a spent day, the lie stands either way, and the line again decides only the strike.
- The same line is used by every one-board-against-the-server comparison: audits, lone checks and spot checks (`blameJudge`'s
  `soloMargin`). Disputes use `blameMargin`.

**What a cheater gains in the 50-60 band: very little.**
- A cheater who knows the line lies just under it at 50 or at 60. Nearly all of a lie's value is in the first few tens of points:
  - The crowd score is soft-capped (`capCurve: "ratio"`, cap 2 to 8 by stage).
  - Example at cap 5 with a group average of 10: a pick that lost 55 scores about −4.5. Lied down to 6 (a 49-point lie, under today's
    line) it scores about +2.2. Lied to 0 (55 points) it scores +3.3.
  - So the band adds about 1 point of round score, once, on a pick that lost 50 to 60. At most it also keeps a streak alive
    (`streakStrong` 2: a pick that lost 53 to 62 lied down to 2 or less), worth 0.25 to 1 a round while the streak lasts.
- The line only catches gross lies: "every move as good as the best", or a blunder's whole loss erased. Those mostly exceed 60, because
  a 50-player team's picks and the bots' picks nearly always include a move losing more.
- What 60 lets through is a naive liar whose worst lie on the job falls between 50 and 60.

**What 50 costs honest players: real, and it grows with traffic.**
- The measured rate is 1 job in 300 (95% interval about 0.01% to 1.8%) against native 17.1, which is what the engine server runs today.
  The old 47.5 was measured against a WebAssembly stand-in.
- At 1,000 daily players that's about 33 failed audits a day (about 1,000 live and 8,800 replayed), so about 65 watch notes a day on
  honest accounts.
- Each one is a person's read, and it keeps that player's matches as fair-play evidence. A live one is also a strike toward the in-match
  bench.
- That noise also cheapens the "judges" watch case as a signal.
- The measured jobs are kinder than real ones. The builder makes 0 to 30 plies after an opening and 3 to 10 picks. A real 50 v 50 runs
  80 rounds, with endgames and up to dozens of distinct picks. `distanceFrom` takes the worst over every move scored, so more moves means
  a fatter tail: the real rate is more likely above 1 in 300 than below.

**My recommendation.**
- **`soloBlame: 60` now.** It's a light, numbers-only change, and it's the director's call (it doesn't reverse a rule of Eric's).
  - It clears everything measured: the max is 50.3 here and 47.5 before.
  - It costs a cheater about a point a round in the band above.
  - It cuts honest strikes by at least the one seen, though 300 jobs can't prove the rate at 60 (no exceedance; 95% upper bound about
    1%).
- **Then measure properly** with `judge-replay-parity.ts`, which can run on the batch runners:
  - 2,000 or more jobs;
  - later plies (up to 80) and endgames;
  - 20 to 30 distinct picks;
  - boss-power jobs (Saw Swap, offers).
  - Set the line at the measured maximum plus a margin (about 1 honest strike in 10,000 audits). If that lands above 60, take it: the
    cost to catching cheaters stays small, for the reason above.
- **Worth a look in the same measurement:** compare only the moves that bear on anyone's score (people's picks, bots' picks and the best)
  rather than every move the devices listed. A lie on a move nobody picked gains nothing, and today it can strike an honest pair.
- **For the person reading a "judges" watch case:** the honest tail against native 17.1 reaches about 50 points. A single failure of 50
  to 55 is noise; a ring fails again and again, because every repeat job of a pair is checked.
