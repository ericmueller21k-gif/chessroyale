# Delta review of #1194, round 4 (the fixes for round 3's M1, S1, S2 and nits)

Branch `claude/online-audit-fixes` at `42e0dea5`. I reviewed only what changed since round 3's head `506bb1eb`: the commits `2adcc3f5`
(fixes), `2464b2a2` (tests), `bffb3a70` and `42e0dea5` (docs). Full lane. I read CLAUDE.md, engine.md, fairplay.md, round 3's review and
probes, the PR body's "Delta review 2 fixes" section and `docs/decisions/2026-12-03-judges-delta2-fixes.md`, then the whole delta, and
followed each new path out to the engine server (`lobby-do.ts` `serve`, `engine.ts` `serverScoreAt` and `containerScore`, and
`engine/server.mjs`). I ran the touched server tests (92, all passing on the head), three new probes, and round 3's marks sim once (2 seeds)
with one change: the engine server held to its container's own rule. I didn't repeat the author's 17 mutations; their list covers this
round's lines.

## Verdict: fix first

Round 3's findings are closed as written. A device with two jobs unchecked judges no more (M1), a rest's audits are owed and made after it
(S1), and a dispute with no verdict fails closed for its devices where audits are due (S2). The tests check each, and D1 and D3 are now
tests.

But every number behind S1 and S2 comes from fake engine servers that answer any number of moves. The real one doesn't. The engine
container answers 400 to more than 8 moves (`engine/server.mjs:130`), `containerScore` reads that as no answer, and the lobby rests. A
crowd lobby's audits often carry more than 8, from the bots' picks alone. This round's owed audit then makes it permanent: the same
audit is asked again after every rest, refused again, and starts a new rest. So one such audit switches the checks off for the rest of
the match, with a healthy server. In round 3's marks sim held to the container's rule, that marks 23.5 of 30 players, 22.5 of 60, and
every player in a small lobby, whose match is unvouched. With no limit, it marks nobody. A modified app can also force it at will (M1).
With S2, a failed verdict now lets a modified app's lie win a dispute against an honest partner and an honest third device. It scores
everyone's paid result, and both honest devices are marked (M2).

## The questions

1. **Are round 3's findings closed as written?** Yes.
   - M1: `judgeDevices` (`lobby.ts:3864`) leaves out an account at `JUDGES.uncheckedJobs` (2), counted in `JudgesRecord.unchecked` by
     account. A failed-closed job adds one for good. An owed audit adds one, and making it takes one off. Every draw goes through
     `judgeDevices`: the round's, `replaceJudge`, the dispute's referee and a late answer's referee. D1 is a test ("D1 (M1)").
   - S1: an audit drawn during a rest, or one with no answer, is owed (`owe`, `lobby.ts:4303`). `payOwed` makes owed audits one at a time
     once the checks are on, on the audits' row (`audit: true`, so `serve` takes it from `"audit"`). Owed audits fail closed when refused
     (`owedScored`) or still unmade at either end of the match (`finishMatch`, `wrapUpIfEmpty`). The claims are corrected in the round-3
     note and the PR body.
   - S2: `fallback` (`lobby.ts:4521`) marks the two judges and the referee where audits are due, and unvouches otherwise. D3 is a test.
   - N1 to N4 are done as asked (the S1 test goes through `ranked()` and `humanResults()`, a majority test exists, "3 to 5.3", the
     harness header, the 14 s note). N5 and N6 are left, with a line each in the note.
2. **Is there a new way for an unchecked or lying answer to score someone else's paid result?** Yes, two. One audit over 8 moves turns
   the checks off for the match. A modified app can cause that on purpose (M1). And since S2 keeps the match vouched, a fallback's pick
   now scores everyone's result, and the pick goes to the device that reports the higher speed (M2). Rule (b) bounds each lie route to
   two jobs per device per match. Once the checks are off for good, the bound depends on the bench alone.
3. **Is there a new way an honest player gets marked or a match unvouched?** Yes, M1: a healthy server held to its real limit costs what
   a whole-match outage does. M2 marks two honest devices per lie. Without M1, the costs of a blip and a spent day are as the note says.
4. **Can the owed state leak, loop or grow?** It loops (M1): an owed audit the server refuses every time is asked again after every rest
   and blocks every owed audit behind it, since `payOwed` always takes the first. It doesn't leak. Both match ends clear it, a lobby hosts
   one match (`judges` and `unvouched` are never reset, and no second match starts), counts are by account so a reconnect keeps them,
   and a stray `owed:` answer after the end falls through harmlessly. It doesn't grow past about one entry a device. Each adds one to two
   accounts, an account at two gets no jobs, and an entry is about 2 KB (probe E1). A 100-device lobby adds about 200 KB to a record of
   about 340 KB, far under the 2 MB a SQLite-backed Durable Object value can hold.
5. **Do the docs and the note say what the code does?** For the mechanics, yes: engine.md, ops.md, the settings comments and the note
   match the code. The claim that "a blip the server recovers from marks nobody" (engine.md; the note's table; the PR body's "What
   players see") holds only for audits of 8 moves or fewer (M1). Two smaller gaps are N1 and N2.

## Musts

**M1. The judges' engine-server requests break the container's 8-move rule. An owed audit turns one such request into a rest for the
whole match.**

The cause: `verdictMoves` (`packages/chess/src/judge.ts:383`) takes the job's picks, every legal move either report names, and every move
either board scored. That is at least the judges' top 8 (`botCandidateMoves`), plus any human or bot pick outside them. `askServer` and
`serverScoreAt` send all of them. The container refuses more than 8 (`engine/server.mjs:130`: `unique.length > 8` gives a 400).
`containerScore` makes the 400 a null, `serverScored` rests the lobby for `serverRestMs`, and from this round the audit is owed. Only the
devices' own route trims to 8 (`index.ts:324`). Fair play splits into groups of 8 (`serverAllMovesAt`). The judges' route does neither.

How often: in a crowd lobby, the bots alone pick outside the top 8 often enough. In probe E1 (6 phones, timed rounds, everyone picking the
best move), audits carried 8, 11, 8, 9, 8, 8, 8, 9 and 8 moves. In the marks sim, 3 to 6 audits a match were over 8, usually round 1's,
which carries people's random picks. Real crowds, picking freely, will be over 8 more often. The same rule hits a dispute's verdict, a
lone check and a late answer's spot check. That part is older than this PR, but this PR's audits ride on it.

What this round adds: `payOwed` asks the oldest owed audit first, and asks it again after every rest. When that audit is over 8 moves,
it is refused at once and the lobby rests again. The rest never ends, the owed audits behind it are never made, and every later audit
is owed. Rule (b) benches each device at two owed audits. When fewer than two devices are left, the host scores and the match is
unvouched. At the end every owed audit fails closed. Round 3's marks sim, held to the container's rule (`probes/judge-marks4.ts`, 2
seeds, 80 jobs, the host answering, the match then ended):

| Devices | No limit (the fakes today): marked; unvouched | The container's limit: marked; unvouched; audits made |
| --- | --- | --- |
| 6 phones | 0 of 6; 0 of 2 | 6 of 6; 2 of 2 (the host scored 67.5 rounds); none |
| 10 phones | 0 of 10; 0 of 2 | 9.5 of 10; 2 of 2 (57.5); none |
| 30 phones | 0 of 30; 0 of 2 | 23.5 of 30; 0 of 2; 1 of 3, the owed one refused 4 of 4 times |
| 60 phones | 0 of 60; 0 of 2 | 22.5 of 60; 0 of 2; 1 of 3, the owed one refused 4 of 4 times |
| 5 computers, 35 phones | 0 of 40; 0 of 2 | 25 of 40; 0 of 2; 2 of 4, the owed one refused 4 of 4 times |

That is the note's "day spent" row, with a healthy server. In round 3's code the same audit failed closed for its pair and rested the
lobby once. Audits came back 5 minutes later.

At will: a modified app that lists every legal move in its answer (its own numbers honest, so nobody is struck) makes its job's audit,
lone check or verdict over 8 moves. Probe E2: after one such answer, 20 minutes of honest play made no audit. The requests over 8 were
the audit and its owed copy, twice. A ring can therefore turn off the engine server's checks for any match. While they're off, each
pair's lie scores up to two jobs before rule (b) benches it, a third account's paid result stands on them, and M2 adds disputes.

Fix:
- **The request** (the engine lane's call): split a request of more than 8 moves into groups of 8 that share an anchor move, as
  `serverAllMovesAt` already does, and measure the waits against `SERVER_WAIT_MS`. Or raise the container's limit for these searches. Either
  way, a report shouldn't decide the request's size. `verdictMoves` could take only the top `botCandidateMoves` of each report, plus the
  picks, the bots' picks and the escapes.
- **A refused request isn't a blip.** A 400 is the container saying it will never answer this request. It should fail closed for that
  job at once (`refused`), with no rest and no owed audit. Give an owed audit a limit of tries, after which it fails closed, so that one
  audit can't block the rest.
- **Why four rounds missed it** (Eric's "fix the cause"): every fake engine server answers any number of moves. That includes
  `judges-ring.ts`'s `serve`, `judges-audit.test.ts`'s `pairMatch`, `judge-audits.ts` and both rounds' marks sims. Put the container's
  rule in one shared fake (over 8 moves: null, as `containerScore` gives) and use it everywhere. The note's tables can then be re-run.
- Probes E1 and E2 should then pass.

**M2. A failed verdict cuts off the third device, and the fallback trusts the speed a device reports. Since S2 keeps the match vouched,
a modified app's lie wins a dispute, scores everyone's paid result, and marks the two honest devices.**

In `dispute` (`lobby.ts:4473`), the referee "races the server's verdict". If the verdict comes back empty, `serverScored`'s verdict branch
falls back at once (`lobby.ts:4608`), before the referee has searched. `fallback` (`lobby.ts:4513`) keeps the judge with fewer strikes,
then the higher `devices[x].nps`. That is the speed the device reported in its speed check (`speed`, clamped to `maxNps`), which a
modified app sets to the top. Before S2 the match was unvouched, so the pick scored nobody's paid result. Now everyone else's result
stands on it, and the two honest devices are marked.

Probe E3: three devices and a bystander. p1 reports the top speed and answers with every legal move, each scored as the best. Its
verdict is over 8 moves (M1), so it is refused at once, and the fallback picks p1. The job scored on p1's lie, p1 has no strike, the
match is vouched, and p1, its honest partner and the honest referee are all marked. Rule (b) lets p1 do this twice a match. Without M1 it
takes a real blip during a dispute.

Fix:
- Where audits are due and a referee is out, a failed verdict hands the job to the referee for its window (`kind: "referee"`), as a
  dispute during a rest does. Fall back only if the referee doesn't settle it.
- The fallback's tie-break shouldn't be a device's own claim. Use the judges' random draw (`jrng`) where audits are due. A liar then wins
  half the time instead of always. Optionally, owe the verdict for blame as an owed audit is owed, so the liar is struck after the rest.
- Make probe E3 a test.

## Nits

- **N1.** engine.md says a blip the server recovers from "marks nobody", but in a lobby of about 6 phones it unvouches the match. The
  pairs that meet again inside the rest are benched, and the host scores. The note says so. The area page should too.
- **N2.** Under rule (b), a device that goes silent while the checks are off can mark two honest partners a match (`useAlone` marks
  the answerer and the silent device). Round 3's estimate of one assumed benching at the first. Add one line to the note.
- **N3.** After a rest, `payOwed` sends the owed audit to the serial container ahead of the round's own audits, at the full node count,
  because `boards` is counted before the round's tasks exist. Each audited round after a rest waits one more search. That's fine
  within 14 s, but worth one line in engine.md.

## Probes

Copy `probes/probe-delta3.test.ts` and `probes/probe-harness4.ts` into `packages/server/test/` and run
`npx vitest run packages/server/test/probe-delta3.test.ts`. Each test asserts what this review argues for, so a failure is a finding as
the code stands. The console lines carry the numbers (`probes/probe-delta3.out`). `probe-harness4.ts` is `judges-ring.ts` with three
additions: `pick` (each person's pick, from the legal moves best first), `timed` (people get the real time to pick each round), and
`serve("capped")`, the container's rule. For M1's table, copy `probes/judge-marks4.ts` to `probes/` at the repo root and run
`npx tsx probes/judge-marks4.ts 2` (`probes/judge-marks4.out`).

| Test | Finding | Today |
| --- | --- | --- |
| E1: 6 phones, everyone picking the best (and with one outlier) | M1 | fails: an audit of 11 (9) moves is refused, the owed copy is refused at every rest's end, all 6 devices are benched, 6 of 7 marked, unvouched |
| E2: one answer padded with every legal move | M1 | fails: no audit is made in the next 20 minutes |
| E3: a padded, lying answer in a dispute, with an honest third device | M2 | fails: the job scored on the lie, no strike, the partner and referee marked, the match vouched |
