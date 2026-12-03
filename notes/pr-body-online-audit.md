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
