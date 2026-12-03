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
