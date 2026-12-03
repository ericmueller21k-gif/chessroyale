# Delta review of #1194, round 2 (the fixes for the first review's M1 and S1 to S3)

Branch `claude/online-audit-fixes` at `8c66dace`. Reviewed only what changed since the first review's head `6e9e893`, that is
`ca2b9610..8c66dace` without main's merge `d6dbdca9`. Full lane. I read CLAUDE.md, engine.md, fairplay.md, the first review
(`review/online-audit-fixes`), the "Review fixes" section of the PR body, the decision note and the whole delta. I ran the first
review's two probes again, four new probes and 25 mutations of the new behavior, using the server tests the delta touches (80 tests, all
passing on the head).

## Verdict: fix first

There is one Must. The new fail-closed audit, built for S3, can be bypassed: while the day's checks are spent or the engine server is
resting, a pair that never agrees is never audited. One account lies, and the other stays silent. The lie scores every round, and the
match still pays in full. The fix is one line. M1 of the first review is closed for honest players.

## The four questions

1. **Is M1 closed in every no-server case?** Yes, for an honest late answer. `lone` is false whenever the judges' checks can't go
   (`lobby.ts:4166`: `checksOn` covers no engine server, `ENGINE_OFF`, residents only, a refusal for the budget, and a rest after a
   failure). Then there's no grace, and the partner keeps its whole `SCORE_TIMEOUT_MS` window. When a lone check is asked and comes back
   empty (refused, an error, or the lobby's 14 s wait), `loneScored` sets `noLone` and settles again. The partner can answer during the
   check, and `judgeTick` doesn't run the partner's 15 s timeout while the check is out, so the window is never cut short. A lone answer
   used alone no longer unvouches the match. The first review's probe-lone-refused now passes in both cases, and the same cases are
   tests in `judges.test.ts` that catch the mutations. But the same change opened M1 below.
2. **Can the budget split be starved or gamed?** Solo and the matches' other searches can't starve the checks, and the checks can't
   starve them. The `<day>:audit` row is the only one they count on (`engine.ts:83`), and both mutations of that are caught. The checks
   can starve themselves, though, and since they now fail closed, that is worth doing for a griefer. The PR's own count is 79 audits in
   80 rounds when the lobby's only devices are two accounts. Two accounts therefore spend the default 1,000 checks in about 13 public
   matches. A device that stays silent also forces a lone check on each job it judges. After that, every public match that day pays as a
   solo game (S1). A D1 error while counting also reads as a refusal (N2).
3. **Does failing closed on a spent row harm honest matches?** Yes, and so does any single failure (S1). Once the slice is spent, every
   later public match that draws an audit pays as a solo game, which is almost every match (0.8^80 is about 0). One failed search of any
   kind during a match rests the server for 5 minutes, and the next audit drawn in that time fails the whole match closed. Probe: one
   failed lone check in a match whose every answer was honest and agreed leaves it `unaudited`.
4. **Does each fix's test catch a mutation?** 16 of 25 mutations are caught. The core of each fix is covered: the whole window, no
   unvouch, the alone board's fair play, the checks' own row, the pair rule, the rest, `checksSpent` and both fail-closed points. Nine
   survive (S3). Most of them are the wiring outside `LobbyCore` that makes the fail-closed real: audits due before the engine woke,
   the DO's refusal signal, and `unaudited` in the rank and the results message.

## Musts

**M1. Staying silent bypasses the fail-closed audit while the checks are spent or the server rests.**
`useAlone` (`lobby.ts:4264`) no longer marks anything. `accept(…, "single")` audits only agreed and two-of-three jobs (`lobby.ts:4223`), so
a job settled on one answer is never audited and never fails closed. The scenario: the day's checks are spent (by a busy day, or by the
same pair forcing lone checks while the server is up), or the server is resting after a failure. Account A answers with a quiet lie on
its own pick, and account B never answers. The first lone check is refused, and after that none is asked (`checksSpent`). B's 15 s pass,
A's answer is used alone, and the lie scores the round. The match is neither `unaudited` nor `unvouched`, so it pays in full, and it
would be ranked once `MODE_RANKS_LIVE.crowd` is on. The cost to the pair is a 15 s wait a round. So the PR's line "an audit it can't make
fails closed … spending the day's checks hides nobody's" doesn't hold for any pair that avoids agreeing.
Probe: `probe-delta.test.ts`, "the fail-closed audit, bypassed by withholding". All 6 jobs settled on one answer, the lie stood on the
pair's own pick, and the match ended with `unaudited` and `unvouched` both undefined.

Fix: in `useAlone`, when `this.auditsDue && t.want >= 2`, call `this.unaudit("a judge's answer stood alone, the engine server unable to
check it")`. With no engine server set up, nothing changes, as the M1 fix intended. With one set up, an answer it couldn't check fails
closed the way an audit it couldn't make does. For honest matches this costs almost nothing extra: `useAlone` is reached only while the
checks are off, and then the match's next audit would fail closed anyway. Make the probe a test in `judges-audit.test.ts`.

## Shoulds

**S1. One failure anywhere fails the whole match closed, and the rest makes disputes unvouch in small lobbies.**
- `serverScored` rests the server for any null that isn't a refusal (`lobby.ts:4441`): a verdict, a re-check, a spot check, a lone check
  or an audit. While it rests, every audit drawn fails the whole match closed (`lobby.ts:4231`). So one 12 s timeout, or one error, in an
  80-round, 100-player match costs all 100 players the match's pay. Before this round, a failed re-check cost nothing, and a failed audit
  let the agreed numbers stand. The PR body names the overload case. A single blip is the more common one, and nobody's behavior causes
  it. Probe: `probe-delta.test.ts`, "one failed lone check, every answer honest: the whole match is unaudited".
- Once the day's checks are spent, every later public match pays as a solo game until midnight UTC. At the default 3,000 that happens
  after 13 to 58 public matches, and two accounts can make it happen on purpose (question 2). The PR leaves raising
  `ENGINE_DAILY_SEARCHES` to Eric before launch, which covers honest volume but not draining.
- While the server rests, `dispute` skips the verdict (`lobby.ts:4388`). With no third device to referee, as in a 2-device lobby,
  `fallback` unvouches the match (`lobby.ts:4414`), so its pay and fair-play evidence go. A transient blip makes the next 5 minutes'
  honest disagreements unvouch. Before this round, they asked the server again.

Fix (choose one): scope `unaudited` to the accounts whose job went unchecked (the pair of a missed audit, and the lone answerer of M1)
rather than the match. Those accounts pay as solo and aren't ranked, and everyone else's result stands. Colluders gain nothing from a
spent budget or a sick server, and an honest blip costs two players instead of 100. `lobbyXpGame`'s `cap`, `writeResult`'s rank check and
the results flag become per player. The smaller alternative: during a rest, keep the audits drawn as owed, make them when the rest ends,
and fail closed only for audits still unmade at the match's end. Either way, let a dispute during a rest still ask for a verdict when
there's no third device.

**S2. The pair rule counts each pair apart, so a ring of accounts gets one free job per pair.**
`auditDrawn` keys on the pair (`lobby.ts:4243`). With k accounts that always agree as the lobby's only devices, the draw's `apart` rule
rotates them through different pairs, and each new pair's first job is unaudited 80% of the time. Probe: unaudited agreed jobs per
match over 24 rounds were 1.0 with 2 accounts, 2.4 with 3, 2.8 with 4 and 3.4 with 5 (10 matches each). The ceiling is
0.8 × k(k−1)/2 per match. A lie stands on each of those jobs, hiding about 29 points on their own pick (the first review's measure). Ranks
are off, so this exposes placement and coins only. A cheap fix: count per account, so each account's second agreed job in a match,
with any partner, is always audited. A ring then gets at most k/2 free jobs. It costs more audits in big lobbies, where a fast device
judges more than once, so measure that with the sim before choosing. The first review's other option, a test of each pair's signed bias
on its own picks, catches rings of any size.

**S3. Nine mutations survive. These are the ones that matter:**
- `auditsDue` using `serverOn` in place of `serverSetUp` (`lobby.ts:3824`), and lobby-do not passing `serverSetUp` (`lobby-do.ts:155`).
  Either one silently turns audits off in a lobby whose engine warm-up failed, which is the fail-open state S3 set out to remove. Add a
  `LobbyCore` test with `serverEngine: false, serverSetUp: true` that expects audits and, with the server failing, `unaudited`.
- The refusal signal. Dropping `refused?.()` (`engine.ts:206`) or not passing `refused` to `serverScored` (`lobby-do.ts:376`) makes a
  spent budget look like a failing server. Nothing fails, because only `LobbyCore` tests feed `refused` in by hand. Add one test through
  `Lobby.serve` with a memory D1 whose audit row is full, expecting `checksSpent` and no `restUntil`.
- `ranked()` ignoring `unaudited` (`lobby.ts:4936`), `writeResult` writing a rank for an unaudited match (`lobby-do.ts:1052`), and the
  results message dropping `unaudited` (`lobby.ts:5040`). All three are harmless while `MODE_RANKS_LIVE.crowd` is false, but the first one
  ranks an unaudited match the day it's turned on. One assertion each in the existing unaudited test would cover them.
- `lone` using `serverOn` in place of `checksOn` (`lobby.ts:4166`). The hung-server test's name says "no audits or lone checks asked", but
  it exercises only audits. Add a lone-check step inside the rest.

## Nits

- **N1.** `noLone` (`loneScored`) is redundant today: every null that reaches it has already set `restUntil` or `checksSpent`, so
  `checksOn` is false (the `noLoneNotSet` mutation survives for that reason). It still guards the one case where the server answers but no
  verdict can be built. Keep it, with a comment saying so.
- **N2.** A D1 error while counting reads as a refusal: `bump` throws, `takeBudget`'s `catch` returns false (`engine.ts:86`), and `serve`
  sets `refused`. That sets `checksSpent`, so the match's next audit fails closed and `judges.auditRefused` counts a D1 blip as a spent
  budget. Report a counting failure separately, or treat it as a failure (a rest).
- **N3.** A partner's answer after its 15 s window is no longer compared for blame. `useAlone` is now reached only with nobody pending,
  so it never records `late`, and `judged` drops the answer. With no engine server, that answer was the only evidence against a lone lie.
  This is minor, because the board keeps no fair-play rows that round either.
- **N4.** A judge leaving during a lone check is now dropped from the job (`lobby.ts:4068`), and no test covers it. The mutation only
  costs up to 15 s of waiting.
- **N5.** The first review's `probe-pair-quiet-lie` plays 60 one-round matches, so every lie is on the pair's first job, the one the pair
  rule leaves at 20%. Its unchanged "52/60" is therefore no regression. The PR's own 30-match test in `judges-audit.test.ts` is the right
  measure of S1, and S2 above extends it to rings.

## Mutations (`probes/mutate-delta.sh <checkout>`, results in `probes/mutate-delta.out`)

| Broken | Caught by |
| --- | --- |
| a lone answer unvouching again; its board's fair play kept | `judges.test.ts` (the late judge with no engine server) |
| the lone check on the match pool | `judges.test.ts` (refused at once) |
| checks counted on the day's row; the day's row not reserved; health leaving out checks | `engine-server.test.ts` |
| the pair rule off | `judges-audit.test.ts` (30 matches) |
| no rest; checks ignoring the rest; verdicts and re-checks ignoring it | `judges-audit.test.ts` |
| `checksSpent` never set; either fail-closed point removed | `judges-audit.test.ts` |
| an unaudited match paying in full | `match-end-save.test.ts` |
| **`lone` on `serverOn`; `noLone` never set; a judge gone during a lone check** | **nothing** (S3, N1, N4) |
| **`refused` not signalled (engine.ts) or not passed (lobby-do)** | **nothing** (S3) |
| **the pair keyed by player rather than account** | **nothing** (equivalent in tests: no accounts) |
| **audits due only once the engine woke; `serverSetUp` not passed** | **nothing** (S3) |
| **`ranked()`, the rank write, the results flag ignoring `unaudited`** | **nothing** (S3) |

(Every "killed" line in `mutate-delta.out` carries a stray "[timeout]" tag. The grep that adds it matches the word "timeout" in test
names. The failures are real assertion failures.)

## Probes

Copy `probes/probe-*.ts` into `packages/server/test/` and run `npx vitest run packages/server/test/probe-delta.test.ts`.
`probe-harness2.ts` is `probe-harness.ts`'s match with k devices and a step to the next round's jobs.

| File / test | Finding | Today |
| --- | --- | --- |
| the first review's `probe-lone-refused.test.ts` | its M1 | both pass (closed) |
| the first review's `probe-pair-quiet-lie.test.ts` | its S1, S2 | both fail as before. The first measures first jobs only (N5); the second is the draw by speed, unchanged and now audited |
| `probe-delta`: one failed lone check | S1 | fails: `unaudited` "the engine server isn't answering" |
| `probe-delta`: a ring of 2, 3, 4, 5 | S2 | 2 passes (1.0); 3, 4 and 5 fail (2.4, 2.8, 3.4 a match) |
| `probe-delta`: bypassed by withholding | M1 | fails: lie stood, neither `unaudited` nor `unvouched` |
