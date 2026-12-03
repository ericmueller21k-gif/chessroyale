## The online-play audit's fixes

**Lane: full** (online sync, the server, fair play). **Label: `full-e2e`.** Branch `claude/online-audit-fixes`, from main at `02758e7`.

The online review (`review.md` and `probes/` on branch `review/fable-online`) found six gaping issues, five promises the code didn't keep,
and code that didn't earn its place. This PR fixes issues 1 to 4, section 2's promises and `TOP_CACHE`, in the brief's order, one commit
each (issues 5 and 6 are #1192's and the ranked audit's). Every probe is now a real test that passes; where I part from a probe is below.
Each call has its own note in `docs/decisions/2026-12-03-*.md`, and `docs/areas/engine.md`, `crowd.md`, `fairplay.md`, `ops.md` and
`squads.md` follow.

1. **A lobby's core is never held across a wait that isn't storage** (`2026-12-03-stale-core.md`). `chatPrefs` read D1 after building its
   core, so a slow read let the match go on and its store then put the old board back (any reconnect with typed chat on). The read now
   comes first, as hello's and chat's do. A sweep of Lobby, SquadsLobby, SquadsParty and DuelGame found no other such path;
   `reportLive`'s late store now checks the lobby is still the same one. `persist()` also refuses a core built before the last store
   (`lobby.staleCore`, a server error), so the mistake can't roll a match back again.
2. **Each socket's size and rate, in every room** (`2026-12-03-socket-limits.md`). `SOCKET_LIMITS` (128,000 characters; a bucket of 60,
   then 20 a second; 100 drops in 10 s close the socket) in the Lobby, Squads' lobby and party and the 1 v 1 room. The Lobby stores nothing
   for a message that changed nothing (as `DuelGame.change`), and a hello wakes the engine container only once its seat is taken.
3. **Judges two accounts can't steer** (`2026-12-03-judges-audit.md`, with the cost math).
   - **The audit:** in a public match, `JUDGES.auditShare` 0.2 of agreed jobs also go to the engine server, whose numbers score the job;
     agreed numbers 50 points (`soloBlame`) or more off it are a failed audit, a strike on both. Audits have their own row of the day's
     searches (`ENGINE_SERVER.auditDailySearches` 1000, at most a third of the day): about half a cent a 50 v 50, 30 cents a day at most.
   - **One answer never stands alone:** past the grace (`graceMs` now 1 s, or twice the first's time) it goes to the engine server, and
     the late answer can still settle it first by matching. With no engine server it's used alone and the match is unvouched, as
     engine.md promised. The after-the-fact spot check (`spotCheckShare`) is gone.
   - **Strikes reach the account:** each is written with the match's results as a watch case by "judges" (`recordJudgeStrikes`, once a
     match).
   - **Pairs and speed:** last round's partners aren't drawn together while anyone else can judge, and the draw uses the lobby's own
     measure of each device's answer times (`measuredNps`), never its claimed speed. `MODE_RANKS_LIVE.crowd` stays false.
   - **The sim** (`many-judges.ts`, honest devices, one seed, now a public match): 105 jobs all settled by two devices, 22 audits and 20
     re-checks (42 searches; the host way 30), lock to reveal median 774 ms and 95th 3.8 s (before: 287 ms and 3.3 s).
4. **What the pages promise, the code does** (`2026-12-03-promises-kept.md`). Chess first: 50 v 50 and Squads aren't ranked yet; a ban
   covers the email or Google account too. A replayed 1 v 1 recording reads each side's points from the game's row, so both result screens
   show the rank change (ranked.md's "loses nothing").
5. **`TOP_CACHE` is gone** (read in four places, never written), with `clearTopCache`. `deepOnDevices` is left, noted in engine.md as a
   follow-up (about 25 references for a switch that's off, and its `capable()` still reads a reported speed).

**Where I part from the probes:** `probe-colluding-judges` expected the pair's lie gone at once, with the engine server never answering;
the audited round now waits for the server, so the test answers it. Its lie (29.2 points) isn't a failed audit, because honest engines
differ by up to 47.5 points, so no strike; it doesn't stand on an audited job, but on the other 80% it can, and `auditShare` is the lever.
Its second test called `drawJudges` with the claimed speed directly; the claim no longer reaches the draw, so the test checks the lobby's
measured speeds and the pair rule instead (both at most 2.2% of jobs, never twice running).

**For Eric:** the public repo shows the judges' protocol, the grace and every fair-play threshold (the review's section 2). Whether that's
fine before launch is your call; nothing here changes it.

### What players see

- **50 v 50, Classic and raids online:** a round's reveal waits for both judges, about half a second longer at the median, and nearly
  4 s on an audited round (one in five agreed rounds in a public match). Nothing on screen changes.
- **A socket that floods** (a script, never the app) is closed with 1008 "Too many messages".
- **Handbook, Chess first:** "Every move in 50 v 50 and Squads is a real chess move. Neither mode is ranked yet." (was "Both are ranked,
  and our scoring is built so the strongest players rise to the top."); "A ban covers the player's email or Google account too, so a new
  account made with it can't play." (was "A banned player can't come back with a new account.").
- **1 v 1:** a result screen after a lost answer (an eviction, a deploy) shows the rank change and its points, as the first answer did.

### Checks changed (old → new)

None guards a rule in `docs/rules/eric.md`.

- `packages/server/test/judges.test.ts`: "a late judge: the first answer is used after the grace time; … a judge that never answers
  brings a spot check now and then" → "a late judge (Dec 3): after the grace the first answer goes to the engine server; the late answer
  can still settle it first; else the server's numbers score it", plus "a late judge with no engine server: … the match pays as a solo
  game". "a cheater whose honest partner was late is caught when the late answer comes" → "…: its lie never scores the job, and it's
  caught …": it now checks the reveal holds the server's number, and the liar's strikes ≥ 1 (was exactly 1: the server's own check may
  strike it too).
- `packages/server/test/boss-powers-lobby.test.ts` (the Saw Swap with judges): a lone judge's job settles `"verdict"` (was `"single"`);
  its losses are unchanged.
- `packages/server/test/ranked-store.test.ts` ("recorded once"): the replay's `before` is the rank before the game, `games: 0` (was the
  rank as it stands, `games: 1`).
- `packages/app/test/handbook.test.ts` (Chess first's claims): "can't come back with a new account" → "A ban covers the player's email or
  Google account too"; adds "Neither mode is ranked yet".
- Nine Squads test files (`squads-*.test.ts`, `device-trust.test.ts`): `clearTopCache()` calls removed.
- New: `lobby-do-stale-core.test.ts`, `socket-limits.test.ts`, `judges-audit.test.ts`; `match-end-save.test.ts` ("a judge's strikes go
  on its account's fair-play record …"); `ranked-store.test.ts` ("a replayed recording … names the game's points").

### Tests

Typecheck; the server, core and Handbook unit tests (2,554); the many-judges sim once (above); the e2e specs touched,
`judges`, `crowd` and `lobby-chat` (it sends `chatPrefs`), phone and computer: 13 passed locally (the container's Chromium is build 1243
and this repo's Playwright pins 1194, so the run pointed `PLAYWRIGHT_BROWSERS_PATH` at a map to it; nothing in the repo changed for it).

## Review fixes (the review of this PR: `review/online-audit-fixes`)

Helper's call on each, recorded in `docs/decisions/2026-12-03-judges-review-fixes.md`. Full lane.

- **M1, a late honest answer unvouched the match:** when the engine server can't check a lone answer (none, `ENGINE_OFF`, the day's
  checks spent, failing or resting), there's no grace now. The partner keeps its whole window (`SCORE_TIMEOUT_MS` 15 s) to answer and
  match, as on main, and the round waits for it, so a fast liar's answer still can't score the job. Only an answer never matched is used
  alone, and then that board's round keeps no fair-play evidence (`noteFair`'s `alone`). The match is never unvouched for it. The
  review's probe-lone-refused cases are now tests in `judges.test.ts`.
- **The budget:** audits and lone checks get their own third of `ENGINE_DAILY_SEARCHES` (`checksCap`, row `<day>:audit`, never the
  day's row). Solo (still at most 1,000) and every other search share the other two thirds, so neither starves the other.
  `auditDailySearches` is gone, so the one Worker variable scales both. **For Eric:** 3,000 is fine for playtests (1,000 checks, about
  12 small public matches a day at worst). Before launch, set it to about 240 times the public 50 v 50s expected a day: at 100 a day that's
  24,000, at most about $7 a day.
- **S1, the quiet lie:** closed down to one round. From a pair of accounts' second job together in a public match on, every agreed job is
  audited (`JUDGES.pairAudits` 2), so a pair's lie can stand only on its first job together each match (80% of the time). The cost lands
  in small lobbies, which repeat pairs most: audits per 80 rounds are 79 with 2 devices, 68 with 6, 49 with 10, 21 with 30 and 17 with 60
  (15 before). That's up to 2.4 cents a match, and a 2 to 3 s wait for the server on most rounds of a small lobby. `pairAudits` 3 trims
  the mid-size lobbies (6 devices: 56) and allows two such lies. **Director's call to keep 2 or loosen it.** `MODE_RANKS_LIVE.crowd`
  stays false.
- **S2:** the three surviving mutations now fail tests: answer times recorded (`measuredNps`), last round's pair kept apart, and
  `reportLive`'s same-lobby check. The draw still favors fast devices (27% together for a fast pair among 8 phones), but every job of
  theirs after the first is audited, so it buys colluders nothing.
- **S3:** no answer from the engine server (in time, or an error) rests it for the judges for `serverRestMs` (5 minutes), as with no
  server, so a hung container costs one 14 s wait in that time. A refusal for the budget ends the match's checks only. **An audit it can't
  make fails closed:** the match is `unaudited`, so it pays as a solo game and isn't ranked. It keeps its fair-play evidence, so spending
  the day's checks hides nobody's. The results say "Our server couldn't check this match, so it pays as a solo game." Ops counters:
  `judges.auditRefused`, `lobby.unaudited`. Audits are due once the engine server is set up (`LobbyIO.serverSetUp`), whether or not it
  answered as the match began.
- **Not done, for the director:** S3's load test of concurrent matches on the single `standard-2` (`engine-1`) is the `ops` delegate's
  job before launch, and it matters more now: an overloaded server's timeouts make public matches pay as solo games. S4 (placing the
  honest tail past `soloBlame` with a few thousand jobs) is deferred: strikes cost reviewer time only, and the run belongs to the
  `engine` delegate. N2 is fixed in crowd.md. N3 (a no-op message's `activeAt` after an eviction) is left as is: the review calls it
  harmless, and storing it again would undo the socket-limits fix.

### Player-visible

- A public match whose audit the server couldn't make now shows "Our server couldn't check this match, so it pays as a solo game." on
  the results, in place of the unranked line.
- A round whose judge is late while the engine server is out now waits for the judge, up to 15 s, instead of going on after 1 s.

### Checks changed (old → new), review fixes

None guards a rule in `docs/rules/eric.md`.

- `judges.test.ts`: "a late judge with no engine server: the first answer is used alone, and the match pays as a solo game" → "…: it
  keeps its whole window to match, and an answer never matched counts only for its own round" (agreed after 6 s; never answered: used
  after 15 s, no fair-play rows from it, not unvouched). New: the lone check refused at once; measured speed; last round's pair apart.
- `judges-audit.test.ts`: "an honest pair audited …; the server down: the agreed numbers stand" now expects one failure (the server rests,
  so no re-check is asked) and `unaudited`. New: the budget refusal, the hung server's rest, and the pair rule over 30 matches.
- `engine-server.test.ts`: new, the checks' own slice. `match-end-save.test.ts`: new, unaudited pays as solo and keeps fair play.
  `lobby-do-stale-core.test.ts`: new, `reportLive` after a close (N1).

### Tests (review fixes)

Typecheck (server, core, chess, app). Server and core unit tests: 2,612 passed, plus the new ones. Each new check was proved by breaking
it: no answer times, no partners, no pair rule, no rest, failing open, the `reportLive` check and the grace kept on with no lone check all
fail a test (the last one hangs the alarm loop). The e2e specs `judges`, `crowd-scoring` and `crowd` on phone and computer (ENGINE_OFF,
so they run M1's wait): 11 passed and 1 failed, twice. The failure is `crowd-scoring.spec.ts:107` on phone at 320 px, where the
scoreboard's fire icon touches a bot's name. It's a solo game, which nothing in this diff reaches, and main's last full run passed it.
The local Chromium is build 1243 mapped in for Playwright's pinned 1194, so text widths differ. CI's run on this PR decides it.

## Delta review fixes (the delta review of this PR: `review/online-audit-fixes-delta`)

The helper's calls are in `docs/decisions/2026-12-03-judges-delta-fixes.md`. Full lane.

- **M1, staying silent bypassed the fail-closed audit:** where audits are due (an engine server set up, a public match), an answer used
  alone now fails closed the way a missed audit does. It does so for every device given the job, the silent partner included, because the
  lie can favor the silent account's pick. With no engine server set up, nothing changes. The review's probe is now a test: while the
  day's checks are spent, the lie still scores its round (nothing can check it), but both accounts are paid as a solo game and unranked.
- **S1 (the director's call, the review's first option):** `LobbyRecord.unaudited` is per player now (player → first reason), and
  `unauditedFor` also covers another seat of the same account. It marks the pair of a missed audit and M1's devices. Only those players are
  paid as a solo game and unranked: `lobbyXpGame`'s cap, `writeResult`'s rank check, `rankedFor` and the results message are per player,
  and `ranked()` no longer reads it. Everyone else's result stands, and draining the day's checks gains colluders nothing. (Corrected
  by delta review 2: a blip marked every pair audited in the next 5 minutes, about a third of a big lobby and all of a small one, and a
  spent day about a third of a big lobby and all of a small one. Round 4 makes a rest's audits owed: below.) During a rest, a dispute with no third device still asks the engine server for a verdict. Per-player scoping
  was small, so the smaller alternative wasn't needed.
- **S2, measured and not taken:** counting each account's second agreed job would audit nearly every round of a big public 50 v 50 (one
  run of the new `packages/sim/scripts/judge-audits.ts`, audits per 80 agreed jobs: 30 phones 19 → 75, 60 phones 14 → 70, 5 computers
  and 35 phones 36 → 73), and every audited round waits 2 to 4 s on the one engine server. So the pair rule stays (`pairAudits` 2). A
  ring of 5 accounts keeps about 3 to 5.3 unaudited jobs a match (alone: 4.7; among 25 phones: 5.3). Ranks are off for 50 v 50, so this
  exposes placement and coins only. **For the director:** the follow-up that closes rings at no audit cost is the review's other
  option, a test of each pair's signed bias on its own picks, for the `engine` or `fairplay` delegate.
- **S3:** each of the review's surviving mutations (its table lists eleven) now fails a test. New is `lobby-do-judges.test.ts`, which
  drives the Durable Object with the real `engine.ts`: a spent budget is a refusal (`checksSpent`, no rest), and audits are due when the
  server is set up but never woke. There are also an engine-level test of `refused`, a `serverSetUp` LobbyCore test, a lone-check step
  inside the rest, the pairs keyed by account, and the rank, the rank write and the results message for an unaudited player.
- **N1:** the comment, plus a test (an answer from the server that no verdict can be built from isn't asked again). **N2:** a D1 error while
  counting is a failure: `takeBudget` returns null, so `refused` isn't called, and the server rests. **N3:** a partner past its window
  that's still in the match is compared when its answer comes (`late`), so a third device can still catch a lone lie. **N4:** a test of
  a judge gone during a lone check. **N5:** nothing to do.
- **The ops counter** `lobby.unaudited` now counts players, once each as their result is queued. Before, it missed every unaudit made
  outside `Lobby.serve`.

**Where I part from the probes:** with 2 devices, "one failed lone check" still marks both players, because the pair is the whole lobby. The
test uses 4 devices, and only the pair of the audit due during the rest is marked, while the other two are paid and ranked as usual. "A
ring of k" fails by design now that the pair rule stays, so its test checks the pair rule's promise instead: only a pair's first job
together goes unaudited, counted by account.

### What players see (delta review fixes)

- An unaudited player's results say "Our server couldn't check your part of this match, so it pays you as a solo game." (was "Our server
  couldn't check this match, so it pays as a solo game."). Only those players see it, and everyone else's results are as usual.

### Checks changed (old → new), delta review fixes

None guards a rule in `docs/rules/eric.md`.

- `judges-audit.test.ts`: "an honest pair audited …; the server down: the agreed numbers stand, and the match fails closed" → "…, and the
  pair's results fail closed" (`unaudited` is `{ p1, p2 }`, was a string). The spent-budget and hung-server tests read each player's
  `unauditedFor`. New: nine tests in "the delta review of #1194" (M1, S1 by player, the dispute during a rest, no lone check during a rest,
  `serverSetUp`, the ring and the pair rule, N1, N3, N4). Their harness is `judges-ring.ts`, the review's probe harness.
- `match-end-save.test.ts`: "a match whose audit couldn't be made (unaudited) pays as a solo game but keeps its fair-play rows" → "a judge
  whose job went unchecked (unaudited) is paid as a solo game, everyone else as ever, and the fair-play rows are kept" (plus another seat of
  the same account, and the counter).
- New: `lobby-do-judges.test.ts` (2 tests), `engine-server.test.ts` ("the judges' word for a spent budget"), `lobby-do-mode-ranks.test.ts`
  ("a judge whose job went unchecked (unaudited): no rank for them …").

### Tests (delta review fixes)

Typecheck (every package). Unit tests: server and core 2,656 passed, app 3,345 passed. Mutations: the review's eleven survivors and nine
of this round's fixes (M1 off, M1 marking only the answerer, unaudit the whole match, the dispute's rest rule, N2, N3, the counter,
another seat's account): 20 of 20 caught. The audit sim was run once (above).
The e2e specs `judges`, `crowd` and `resign` (the results screen) on phone and computer: 13 passed, 7 skipped (the phone-only tests on the
computer). The run used the local Chromium (build 1243) mapped in for Playwright's pinned 1194, and nothing in the repo changed for it. Containers
are off in e2e, so no audit is due there; the unit tests above cover the unaudited results line.

## Delta review 2 fixes (the delta review 2 of this PR: `review/online-audit-fixes-delta2`)

The calls and the numbers are in `docs/decisions/2026-12-03-judges-delta2-fixes.md`. Full lane.

- **M1, a pair once unchecked kept judging:** a device whose account has two jobs unchecked at once (failed closed, or owed from a rest)
  gets no more jobs until some are checked (`JUDGES.uncheckedJobs` 2, `JudgesRecord.unchecked`). Both proposed rules were measured with
  the review's probe D1 and marks bench (one seed): benching at the first unchecked job left 0 of 8 rounds on the lie, but a spent day
  then marked 30 of 30 and 32 of 60 players; benching at the second left 1 of 8 and marked 22 and 22 (20 and 20 with no limit). The
  second is taken. With fewer than two devices left the host scores and the match is unvouched. D1 is a test.
- **S1, a blip's cost:** an audit drawn while the engine server rests, or the one that got no answer, is owed (`JudgesRecord.owed`) and
  made after the rest, one at a time, for blame only; one refused for the day's budget, or still unmade when the match ends, fails closed.
  About 60 lines with comments. In the review's marks sim (2 seeds), one blip now marks nobody in lobbies of 10 to 60 devices (before:
  9.5 of 10, 14.5 of 30, 13 of 60, 11 of 40). In a lobby of about 6 phones the pairs that meet again in the rest are out until their
  audits are made, the host scores a few rounds, and the match is unvouched, which costs those players what the blip cost them before.
  **For Eric's budget call**, a day whose checks are spent marks 6 of 6, 9.5 of 10 (both small matches unvouched), 23.5 of 30, 23 of
  60 and 25.5 of 40 players; each 1,000 more audits a day is about 30 cents.
- **S2, a dispute with no verdict:** where audits are due it fails closed for its two judges and the third device, and the match stays
  vouched; a friends' lobby, or one without a server set up, is unvouched as before. D3 is a test. Asking for a verdict during a rest
  even with a referee is left as a note.
- **N1:** the S1 test goes through the lobby's own `ranked()` and `humanResults()`; a two-of-three job's missed audit marks the two that
  matched. **N2:** "3 to 5.3". **N3:** `judges-ring.ts` says it counts draws and marks, never a lie's points or timing. **N4:**
  engine.md's rest sentence says a dispute then costs one 14 s wait. **N5, N6:** left, one line each in the note.

### What players see (delta review 2 fixes)

- Nothing new on screen. Fewer players see "Our server couldn't check your part of this match, so it pays you as a solo game.": nobody
  after a blip the server recovers from in a lobby of 10 or more devices. A device with two jobs unchecked stops judging for a while,
  which players don't see.

### Checks changed (old → new), delta review 2 fixes

None guards a rule in `docs/rules/eric.md`.

- `judges-audit.test.ts`:
  - "… the server down: the agreed numbers stand, and the pair's results fail closed" → "… the audit is owed, and unmade at the match's
    end it fails closed for the pair" (`auditMissed` 1 → 0 at once; the marks after `finishMatch`).
  - "a hung engine server costs one wait, then rests: no audits or lone checks asked until …" → "… the audits drawn meanwhile are owed and
    made after" (on `ringMatch`; nobody marked; the owed audits one at a time, none again while one is out).
  - "M1: the day's checks spent, …": two rounds with a server (was three), then neither device judges again and the host scores.
  - "S1: one failed lone check rests the engine server; the audit due inside the rest fails closed …" → "… is owed, and unmade at the
    match's end it fails closed for its pair alone …" (through the lobby's own `ranked()`; was `ranked()` replaced by hand).
  - "the engine server set up but not woken …": the unanswered audit is owed, and marks the pair as the match ends.
  - New: "the delta review 2 of #1194" (D1, a blip that costs nobody, an owed audit's strike and refusal, D3, N1's majority).
- `lobby-do-judges.test.ts`, "a D1 error while counting is a failure …": the pair is no longer marked at once; the audit is owed.
- `judges-ring.ts`: bystanders, the host scoring when too few devices can judge, and `playOn`.

### Tests (delta review 2 fixes)

Typecheck (every package). Unit tests of server, core, chess and anticheat: 4,686 passed (the touched six files: 98). Mutations: the review's two N1 survivors and 15 of this
round's changes (the bench off, by seat, owed not counted, never lifted; a rest's audit failing closed again; owed never paid, re-asked
while one is out, not failed closed at the end, its lie never struck, its refusal staying owed, asked during the rest; the dispute
unvouching again, missing the referee, failing closed in a friends' lobby): 17 of 17 caught, three of them after a test was added. The
marks sim twice (one seed for M1's two rules, two seeds after).

## Delta review 3 fixes (the delta review 3 of this PR: `review/online-audit-fixes-delta3`)

The calls and the numbers are in `docs/decisions/2026-12-03-judges-delta3-fixes.md`. Full lane. The container is unchanged, so there's no
new image.

- **The cause (four rounds missed M1):** every fake engine server answered any number of moves, and the container answers 400 to more than
  8. Now there's one number, `ENGINE_SERVER.movesMax` (8), and `engine-server.test.ts` checks `engine/server.mjs`'s own copy against it.
  There's also one shared fake, `packages/server/test/engine-fake.ts`: serve's own split in front of a container that rejects more than 8.
  Every judges test, the boss checks' tests, `judges-ring.ts` and the judges' sims (`judge-audits.ts`, `many-judges.ts`, the new
  `judge-marks.ts`) answer through it. Without the split, 18 tests fail.
- **M1, the request:** `Lobby.serve` searches a request over 8 moves in groups the container takes (`serverJudgeAt`). The board's best is
  the anchor in every group, the groups run one after another within 12 s, the request is counted once, and the numbers are merged
  through the anchor. Up to 3 groups search at full nodes; more share three searches' nodes. `verdictMoves` now names only what the job
  and the boards decide, plus each report's top 8, so a padded report can't set the size. This covers verdicts, lone checks and late
  answers' spot checks too. **The wait:** in the sim's timed rounds, 3% to 33% of requests are over 8 moves. Nearly all need 2 groups
  (+2.5 s), at most 3% need 3 (+5 s), and none needs 4. That's 0.1 to 0.9 s a request on average, and at most about 7.5 s, inside the
  lobby's 14 s.
- **M1, a refusal isn't a blip:** the container's 400, or a position Stockfish refuses, is `rejected`. That job fails closed at once, with
  no rest and nothing owed. It counts on `judges.rejected`, and none should come. An owed audit gets 2 tries (`JUDGES.owedTries`), and a
  lost one counts as a try. Then it fails closed for its pair alone, and the owed audits behind it are made.
- **M2:** when a dispute's verdict fails while its third device is still out, that device settles it in its window, two of three. The
  fallback comes only after that, and its tie-break is the judges' random draw, never a reported speed (in the test, the liar's answer is
  kept 3 times in 8, whatever it reports). I did this in every lobby, as a dispute during a rest already works. Owing the verdict for
  blame is left out: it isn't small.
- **The tables, re-run** (`judge-marks.ts`, 2 seeds). A healthy server now marks nobody. The review's capped run, with no split, marked 6
  of 6, 9.5 of 10, 23.5 of 30, 22.5 of 60 and 25 of 40. A spent day, and an outage for a whole match, mark 6 of 6, 9.5 of 10, 23.5 of 30,
  23 of 60 and 25.5 of 40, as round 4 said. **Corrected:** a blip marks nobody, but it unvouches both 6-phone and both 10-phone matches,
  with the host scoring 26 and 13 rounds (N1; round 4's table said nobody at 10). The round-4 note says so now.
- **N2** (a silent device can mark two honest partners a match under rule (b)) and **N3** (after a rest, the first audited round waits
  one more search) are in the note and engine.md.

### What players see (delta review 3 fixes)

- Nothing new on screen. A round whose audit is over 8 moves reveals about 2.5 s later (5 s in the rare 3-group case). Before, that audit
  was refused and the lobby stopped checking, often for the rest of the match. With a healthy server, nobody sees "Our server couldn't
  check your part of this match, so it pays you as a solo game." any more; before, most of a lobby could.

### Checks changed (old → new), delta review 3 fixes

None guards a rule in `docs/rules/eric.md`. No test was removed or loosened.

- `judges-ring.ts`: `serve` answers through the shared fake (was its own answer to any number of moves) and adds `"rejected"`. It also
  gains `timed` (the real time to pick), `pick` and `sent`.
- `judges.test.ts`, `judges-audit.test.ts` (`pairMatch` and the owed loop), `boss-check.test.ts`, `review-fable-b3.test.ts`,
  `delta-review-fable-b3.test.ts`, `delta2-review-fable-b3.test.ts`, `boss-powers-lobby.test.ts`: their engine server answers through
  the shared fake. The numbers are the same for 8 moves or fewer; more are split and merged.
- `engine-server.test.ts`: the container stand-in answers 400 to more than 8 moves. New tests cover `server.mjs`'s limit against
  `movesMax`, `serverJudgeAt`'s groups, nodes, count and merge, and `rejected`.
- `lobby-do-judges.test.ts`: the container stand-in holds the 8-move rule and can answer honestly. New: an audit over 8 moves through the
  Durable Object, searched in groups and made.
- chess `judge.test.ts`, "the engine server's verdict decides…": now also checks that `verdictMoves` is what an honest report lists, and
  nothing a padded one adds.
- New in `judges-audit.test.ts`, "the delta review 3 of #1194": E1, E2 and E3; a verdict with no answer, or rejected, settled by the third
  device; the fallback's draw; a rejected audit and owed audit; the try limit; a lost owed audit.

### Tests (delta review 3 fixes)

The typecheck passes for every package. Unit tests: server 2,153 passed, core 521 passed, and chess 1,893 passed with 2 skipped (they need
Docker). I ran 10 mutations, each on the five touched test files, and all 10 were caught: the referee handoff off, the tie-break by
reported speed, no try limit, a rejection resting the server, a rejected audit owed, a rejected owed audit waiting, `verdictMoves`
untrimmed, no split, no anchor shift, and a lost owed audit not counted as a try. The last one survived the first run, so I added its test.
The Durable Object's split test also failed under unrelated mutations at first: the lobby seeds itself, so its first audit sometimes came
from a turn where only bots picked. It now plays until an audit needs groups, and passed three runs in a row. The marks sim ran once,
2 seeds, all four modes and the timed table.

## Delta review 4 fixes (the delta review 4 of this PR: `review/online-audit-fixes-delta4`)

The calls, the measure and the numbers are in `docs/decisions/2026-12-03-judges-delta4-fixes.md`. Full lane. The container is unchanged, so
there's no new image.

- **B1, one list of a job's moves:** a judge's board and the request sent to check it were two lists, and round 5's trim let them differ.
  A padded move stayed on the board, wasn't asked, and the verdict took it from the first judge's board. Now one function, `jobMoves`,
  gives both: the job's picks, escapes and offers, a report's top 8 as the bots see them, and its bots' picks. `baseBoard` drops any other
  move a report lists, `verdictMoves` names every move the boards carry, and `verdictBoard` takes from a judge's board only a pick or a
  bot's pick the server left out, never above its best. Padding starts no dispute and reaches no verdict, audit or fair-play record. An
  honest report's board is unchanged. My call as the engine lane: a boss power's allowed search keeps every allowed move (the job's list
  bounds it), so fair play sees what the device searched.
- **M1, requests that fit the shared queue:** a split request's groups share 1.5 searches' nodes (`ENGINE_SERVER.splitSearches`, was 3
  full searches) and go to the container together. A split request takes about 4 s (was up to 7.8 s), so two at once both fit the 12 s
  and a third behind them runs out. The measure (`group-nodes.ts`): at 1M nodes a move's loss moves a median 1.15 points from 2M's, about
  as far as 2M's is from 4M's (0.8). Owed audits are asked only between rounds, never ahead of a round's own audit. A count costs at most
  1.5 searches of the container (engine.md, ops.md).
- **m2, the root cause:** the shared fake had the container's 8 moves but no clock. It now has one queue, each search's time by its nodes,
  a request's 12 s, and each answer delivered when the container would give it. The judges tests and the judges' sim serve on it. Its
  first version answered at once while charging time, and the sim then showed owed audits piling up (5.5 of 6 marked after a blip): the
  fake's artifact, fixed by delivering on time. The rule is in `.claude/LESSONS.md`, "A fake engine container with no limits, twice".
- **m1:** a verdict that strikes nobody draws the bots' picks from its own numbers (`verdictBots`), never a device's list. One that strikes
  a judge uses the other's.
- **Nits:** the docs no longer say a padded report's numbers score nobody (n1), N3's "one more search" is replaced (n2), and the anchor
  stays the first judge's best, as it only moves later groups by search noise now (n3).
- **The sim, re-run on the clock** (`judge-marks.ts`, 2 seeds): every marks cell is the same as round 5's. In timed rounds no request ran
  over 12 s, and the longest took 4.05 s.

### What players see (delta review 4 fixes)

- Nothing new on screen. A round whose audit is over 8 moves reveals about 1.4 s later than one that isn't (round 5: 2.5 s, or 5 s for 3
  groups). Two lobbies' split requests at once no longer time out, so they don't rest the checks for 5 minutes. A device that pads its
  answer can no longer get its honest partner struck, and after a rest an owed audit no longer holds up a round.

### Checks changed (old → new), delta review 4 fixes

None guards a rule in `docs/rules/eric.md`.

- chess `judge.test.ts`, "the engine server's verdict decides…": it checked that the request left a padded report's moves out. Now it
  also checks the board: a padded report's board equals the honest one, `jobMoves` is what an honest report lists, a spot check's request
  names the board's moves, and `verdictBoard` fills only a pick, capped at the server's best.
- `engine-server.test.ts`: the groups' nodes were 2M each (up to 3 groups), now 1M each for 3 groups (1.5 searches shared).
  "More than fullGroups groups share that many searches' nodes; a group unanswered is no answer, nothing more sent" is now "any number of
  groups share 1.5 searches' nodes, all sent at once; a group unanswered is no answer": every group is sent (5 calls, was 2), by design.
- `engine-fake.ts`: `serveAll` takes a clock (`ContainerQueue`, `onQueue`, `clockedAsks`). On it, an answer comes when the container would
  give it (the harness's clock moved on), and a request past 12 s on the queue is no answer. `judges-ring.ts`, `judges.test.ts` and
  `judges-audit.test.ts`'s `pairMatch` serve on it, and the ring exposes `clock` and `askedScoring`.
- `judge-marks.ts` serves on the clock. Its timed table's "average wait added" (2.5 s a group) is now the average and longest time on the
  container's queue, and the count over 12 s.
- New: `engine-queue.test.ts` (the real `serverJudgeAt` on the queue: a split request's time, T1, T2 and three at once), and
  `judges-audit.test.ts`, "the delta review 4 of #1194" (P1 to P6 and the lobby's T1). New measure: `packages/sim/scripts/group-nodes.ts`.

### Tests (delta review 4 fixes)

The typecheck passes for every package. Unit tests: chess, core and server together, 4,576 passed and 2 skipped (they need Docker), 9
more than round 5's. I ran 9 mutations, one or more per fix, each on the touched test files, and all 9 were caught:
the board keeping padding, `verdictBoard` filling every template move, `verdictMoves` without the boards' moves, groups at full nodes,
groups one after another, the owed guard off, owed audits asked at lock as before, a no-strike verdict's bots from the closer judge, and
the fake without its clock. The owed guard survived its first run, because no test answered an owed audit mid-round, so the lobby's T1 now
does. The marks sim ran once, 2 seeds, all four modes and the timed table, and `group-nodes.ts` once on 12 positions.
