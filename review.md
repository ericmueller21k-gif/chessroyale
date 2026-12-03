# Review of #1194, the online audit's fixes

Branch `claude/online-audit-fixes` at `6e9e893` (from main `02758e7`; it merges cleanly onto today's main `1327cd4`). Full lane.
Read: the PR body, CLAUDE.md, engine.md ("many judges"), crowd.md, fairplay.md, ops.md, the audit (`review/fable-online`) and its
probes, and the whole diff. Ran: the server, core and Handbook unit tests (161 files, 2,554 tests, all pass), the server typecheck
(clean), three probes, and 19 mutations (each new behavior broken in turn, to see whether a test catches it).

## Verdict: fix first

One Must. When the engine server can't take a lone check, a single honest answer more than a second late now unvouches the whole
match. The match then pays as a solo game, and nobody in it gets a fair-play record for it. Before this PR that case cost nothing.
Everything else can merge as it is, or go in a short follow-up.

## The four questions

1. **Each issue closed?** Issue 1 (the stale core): yes. My own sweep of Lobby (fetch, webSocketMessage, alarm, serve, servePhase2,
   tellParty, reportLive), SquadsLobby and SquadsParty found no other core held across D1, KV or a fetch. The `persist()` guard has
   no false positive on any path I traced: a core persisted twice in one event (webSocketMessage then tellParty, create, alarm) keeps
   its count. Issue 4 (sockets): closed. No app path comes near the limits. A reconnect gets a fresh bucket, the app keeps no offline
   queue (`net.ts:685`), and every client reconnects on any close (`net.ts:596`, `duel.ts:215`, `squads.ts:340`), so a mistaken
   close costs one reconnect. Issue 3 (the lone answer): closed while the engine server answers. Without one, the fix overshoots (M1).
   Issue 2 (two accounts): only gross lies are closed (S1).
2. **Colluders?** Yes, two accounts still steer 50 v 50 scores. A lie under `soloBlame` on their own pick stood in 52 of 60 rounds,
   with no strike and nothing on either record (S1). The audit itself can't be gamed: `jrng` is `Math.random` in production
   (`lobby.ts:3614`), and a failed audit re-scores correctly: the server's numbers score the job and both judges are struck
   (`judges-audit.test.ts`, checked by mutation). It fails open, though, once its row of the day is spent or the server is sick (S3).
3. **A real 100-player match?** An audited round waits up to `SERVER_WAIT_MS` 14 s, and nothing remembers that a search failed, so a
   hung engine container costs that on every audited round (S3). There is no separate turn timer for the wait to break: the scoring
   phase ends only on the judges' timers. No socket closes by mistake (above).
4. **Tests, ranks, Handbook.** 16 of 19 mutations are caught. Three are not: the lobby recording each device's answer times, the
   lobby recording last round's partners, and `reportLive`'s same-lobby check (S2, N1). `MODE_RANKS_LIVE.crowd` is still false
   (`settings.ts:4100`). Both Handbook lines are true. Neither mode records a rank, and a ban blocks sign-in on the email or Google
   identity (`fairplay.ts:326`, `ban-gate.ts`).

## Musts

**M1. An honest answer a second late unvouches the match whenever the engine server can't take the lone check.**
`lobby.ts:3976` sends a lone answer to the server only while `serverOn`; otherwise `useAlone` unvouches at once (`lobby.ts:3983`,
`:4040`). `loneScored` does the same when the server returns nothing (`lobby.ts:4323`). That covers three cases:

- No engine server, or `ENGINE_OFF` (the kill switch).
- The day's budget spent. `takeBudget` refuses before any fetch (`engine.ts:199`), so the null comes back in one D1 round trip, long
  before the late partner's answer.
- The engine server failing or timing out.

In each case, the promise in engine.md and the PR ("the late answer can still settle it first by matching") doesn't hold. The partner
gets only the grace, `graceMs` 1 s or twice the first's time. An unvouched match pays every player as a solo game
(`lobby-do.ts:939`) and drops every player's fair-play evidence for it (`lobby-do.ts:1022`).

That has two costs:

- **Honest players.** `ENGINE_DAILY_SEARCHES` isn't set in `wrangler.jsonc`, so the cap is 3,000 searches a day. Solo and the audits
  draw on the same daily total, and the sim's 50 v 50 makes 42 searches. Past roughly 70 matches a day, every match with one answer
  more than a second late pays as solo.
- **Cheaters.** A judge playing with an engine's help can answer late on purpose while the server is out. The whole match then keeps
  no fair-play evidence, including the evidence against them.

On main, the same late answer cost nothing: I ran the no-server probe against main's `lobby.ts` and it passes.
Probe: `probes/probe-lone-refused.test.ts`. Both tests fail: the server refusing at once, and no server, each with the partner
answering 1.3 s after the first answer.

Fix: while a judge is still pending and the lone check can't be made, or came back empty, wait for that judge up to
`SCORE_TIMEOUT_MS`, as the code already does for a judge with a strike. Use the answer alone, and unvouch, only if the partner never
answers. A faster alternative keeps the round moving and marks the job unconfirmed instead: a late answer that matches
(`lateAnswer`) confirms it, and only jobs still unconfirmed at the match's end unvouch it. Either way, `judges.test.ts:323` ("a late
judge with no engine server … pays as a solo game") changes with it.

## Shoulds

**S1. Two accounts still steer the 50 v 50 with any lie under 50 points on their own pick.** The probe is the audit's own scenario:
the pair are the only devices, bots fill the rest, and both report their worst pick as the best move. With the shipped settings, the
lie stood in 52 of 60 rounds and hid 29.2 points each time. Only 8 rounds were audited, and none struck anyone, because an audit fails
only when a move is 50 points or more off the engine server's (`settings.ts:3696`, `lobby.ts:4302`). So nothing reaches either
account. That leaves the placement and the top-3 coin bonus open to two accounts. Ranks are safe while `MODE_RANKS_LIVE.crowd` stays
false.

The threshold is sized for the wrong signal. The honest noise in `reports/judge-determinism.md` (median 6.1, 90th percentile 24.1,
maximum 47.5) is the worst move of each job against the server. A lie sits on the pickers' own move, every time, in the same
direction. A test of that signal would separate the two cleanly. Two options:

- Over a match's audits, add up the signed difference (agreed minus server) on the judges' own picks, and strike when the average
  favorable bias over 3 or more audits passes a level the sim sets.
- Audit every agreed job when the lobby's judges are 3 accounts or fewer. That is exactly the probe's case, at about 80 searches, or
  2.4 cents, a match.

Until one of these lands, the PR's headline "Judges two accounts can't steer" overstates what it does. The decision note is honest
about the other 80% of jobs; the headline and crowd.md should be too.
Probe: `probes/probe-pair-quiet-lie.test.ts`, first test (it fails and prints `stood 52/60, audited 8/60, … strikes 0`).

**S2. A measured speed still pays for answering fast, and the lobby's half of it is untested.** Two devices answering at a
computer's pace among 8 phones judge together 27.3% of jobs, against an honest pair's 2.2% (the same probe file, second test). Real
computers are meant to weigh more, but a modified app reaches that pace with a native engine, so this is the old claim made with
timing. The PR's test of it (`judges-audit.test.ts:176`) gives every device the same speed. Two mutations survive:

- With `d.ms` never recorded (`lobby.ts:3933`), every device reads as `defaultNps` and speed weighting is off, and no test fails.
- With `this.jr.partners` never written (`lobby.ts:3843`), the pair rule is off in the lobby, and no test fails. The rule's only test
  calls `drawJudges` with its own partners.

Add a lobby-level test for each.

**S3. A sick or saturated engine server stalls every audited round, and then the audit quietly stops.**

- Nothing remembers a failed or timed-out search. `audited(t, null, true)` lets the agreed numbers stand, and the next audited round
  asks again (`lobby.ts:4020`). A hung `engine-1` therefore costs 14 s on each of about 16 audited rounds in a 50 v 50, plus each lone
  check. After one timeout, skip audits for the rest of the match, or for a few minutes, and treat `engineUp` as false.
- `engine-1` is a single `standard-2` container (`wrangler.jsonc:43`). It serves every lobby's verdicts, re-checks and now audits and
  lone checks, as well as the Hidden Boss's moves. The PR roughly doubles a 50 v 50's searches (42 against the host way's 30). The
  sim's 3.8 s 95th percentile is one match alone; the `ops` delegate should load-test concurrent matches before launch.
- Past `auditDailySearches` (about 50 matches a day at about 20 audits each), audits stop with no count on the ops page. That is the
  state colluders want. Count refused audits (for example `judges.auditRefused`).

**S4. Each failed audit now opens or reopens a watch case for two accounts, cleared ones included** (`fairplay.ts:671`), and queues a
deep re-check of their matches (`queueDeep`). `soloBlame` 50 sits 2.5 points above the worst of 201 measured jobs, and a 50 v 50
makes about 16 audits plus its lone checks, so honest strikes from the tail will come. Run `judge-determinism.ts` over a few thousand
jobs to place the tail before launch. Strikes are invisible to players, so this costs reviewer time only.

## Nits

- **N1.** `reportLive`'s new `this.record === rec` check (`lobby-do.ts:540`) has no test. The `reportLiveSame` mutation survives.
- **N2.** crowd.md:66 says "one device's answer never stands alone". Without an engine server it does, and the match is unvouched.
  The PR body's "both at most 2.2% of jobs" holds only for devices of equal speed (S2).
- **N3.** A no-op message no longer stores `activeAt` (`lobby-do.ts:418`). After the object is evicted, the stored value is older
  than the last message, so a private lobby could close a little early. The comment says the alarm "reads it from memory", which
  isn't there after an eviction. In practice this is harmless.

## Mutations (`probes/mutate.sh <checkout>`)

| Broken | Caught by |
| --- | --- |
| each room's `socketAllows` (lobby, duel, squads, party) | `socket-limits.test.ts` (each room) |
| the no-op store skip | `socket-limits.test.ts` |
| the hello waking the engine before the seat checks | `socket-limits.test.ts` |
| `persist`'s stale-core guard | `lobby-do-stale-core.test.ts` |
| the audit off / a failed audit striking nobody | `judges-audit.test.ts` |
| the lobby drawing by the claimed speed | `judges-audit.test.ts` |
| the lone check off / no unvouch when used alone | `judges.test.ts` |
| strikes not written / written twice | `match-end-save.test.ts` |
| the replay naming no points | `ranked-store.test.ts` |
| **the lobby recording answer times** | **nothing** (S2) |
| **the lobby recording last round's partners** | **nothing** (S2) |
| **`reportLive`'s same-lobby check** | **nothing** (N1) |

(The mutation that turns off `socketAllows` itself didn't apply, since its signature defeated the regex. The four per-room mutations
cover it.)

## Probes

Copy `probes/probe-*.ts` into `packages/server/test/` and run `npx vitest run packages/server/test/probe-*`. `probe-harness.ts` is
`judges-audit.test.ts`'s `pairMatch` with the clock, the server switch and the judges' random source as arguments.

| File | Finding | Today |
| --- | --- | --- |
| `probe-lone-refused.test.ts` | M1 | both fail; the no-server test passes against main's `lobby.ts` |
| `probe-pair-quiet-lie.test.ts` | S1, S2 | both fail (52/60 rounds, 27.3% of jobs) |
