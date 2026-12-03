# Delta review of #1194, round 3 (the fixes for round 2's M1, S1, N2 and N3)

Branch `claude/online-audit-fixes` at `506bb1eb`. I reviewed only what changed since round 2's head `8c66dace`: the commits `68566524`
(fixes) and `506bb1eb` (docs), without main's merge `d7295d32`. Full lane. I read CLAUDE.md, engine.md, fairplay.md, round 2's review, the
"Delta review fixes" section of the PR body, `docs/decisions/2026-12-03-judges-delta-fixes.md` (the round's own note) and
`docs/decisions/2026-12-03-promises-kept-online.md`, then the whole delta. I ran the touched tests (93, all passing on the head; CI is green on
the head too), three new probes, one sim of the players each failure marks, and 21 mutations of this round's changes. I also ran the sim
once with the fix proposed under M1.

## Verdict: fix first

Round 2's findings are closed as written. An answer used alone now fails closed (M1), a failure marks its judges and not the whole match
(S1), a D1 error is a rest (N2), and a late partner is compared (N3). The tests catch the mutations of each (table below).

But scoping `unaudited` to the judges opened a new route (M1 below). Marking a pair is all that happens to it: the pair keeps judging, and
while the engine server can't check (any 5-minute rest, or a day whose checks are spent), every later job it judges scores on its numbers,
unchecked and at no further cost. In round 2 that bought nobody anything, since the whole match paid as solo. Now everyone else's result is
paid in full, and would be ranked, on those numbers. That includes a third account of the ring that never judges. The simplest fix is one
filter. Measured, it leaves a blip's cost as it is but makes a spent day cost more, so a narrower version is proposed too.

S1's per-player scoping works, but the notes overstate it: one blip doesn't cost two players, and a spent day still costs about a third of
a big lobby's players (S1 below).

## The four questions

1. **Are M1, S1, N2 and N3 closed?** Yes.
   - M1: `useAlone` marks the answerer and every device given the job when audits are due (`lobby.ts:4296`). The bypass probe is now a
     test, and the four mutations of it (off, answerer only, silent one only, on `auto` alone) are all caught.
   - S1: `unaudited` is per player, and pay (`lobby-do.ts:948`), the rank write (`lobby-do.ts:1054`), `rankedFor` and the results message
     read it per player through `unauditedFor`, which also covers another seat of the same account. Each of these mutations is caught.
     A dispute during a rest with no third device asks for a verdict (`lobby.ts:4419`).
   - N2: `takeBudget` returns null on a D1 error, `serverScoreAt` signals `refused` only for `false`, and the lobby rests. Both mutations
     are caught, the second by the new DO-level test.
   - N3: `useAlone` records a connected partner as `late` (`lobby.ts:4293`). Both mutations are caught.
2. **Does per-account scoping open a new route?** Yes. A marked pair keeps judging, unchecked, and others' results stand on it (M1). A device
   that stays silent while the checks are off marks its honest partner and is never struck. It is bounded only by how often it's drawn,
   and M1's fix bounds it to one partner a match. Skipping an audit by account doesn't work: `auditDrawn` and `unauditedFor` both key on
   the account.
3. **Is the kept pair rule sound?** Yes, as a cost call. I read `judge-audits.ts`. It counts the three rules after the fact over the same
   jobs and draws, so the difference between them is the rule alone. "Either account's second job" audits almost every round of a big
   lobby, because each device judges 2 to 5 jobs a match. The ring's 0.8 × k(k−1)/2 free first jobs is the same exposure as before. With
   the checks off, though, the exposure is unbounded until M1 is fixed.
4. **Do the docs match the code?** The code-facing text does: engine.md, ops.md, the settings comments and the protocol comment. The claims
   about cost don't. "An honest blip costs two players instead of 100" (the decision note, line 5; the PR body) is wrong by the sim (S1). "3 to 5
   for a ring of 5" leaves out the table's own 5.3 (N2).

## Musts

**M1. A marked pair keeps judging: while the checks are off, its numbers score every later job unchecked, and everyone else's result
stands on them.**
`unaudit` (`lobby.ts:4269`) only writes the mark. `judgeDevices` (`lobby.ts:3845`) still draws a marked device, and `accept`
(`lobby.ts:4244`) and `audited` (`lobby.ts:4571`) settle the job on the pair's numbers. Once a pair is marked, each later job it judges
while the checks are off is another missed audit that changes nothing. They're already paid as solo, and nobody is struck.

Round 2 marked the whole match, so a lie couldn't pay anyone. Now only the judges are marked, and everyone else is paid in full on the
pair's numbers: their placement, the 50 v 50's top-3 coins, and their rank once `MODE_RANKS_LIVE.crowd` is on. A ring of three accounts
gets the gain by having one of them never send a speed check, so it never judges. In a public 50 v 50 that bots fill (the outside review's
issue 2), the pair's numbers also choose the bots' picks, and with them the crowd's move.

The checks are off in two cases:
- **Any rest.** One failure rests the server for 5 minutes, about 10 real rounds. During a rest the close calls are re-checked by the
  judges themselves (`startJudging` sets `job.recheck` when `!judgeServerOn`), so nothing at all checks the pair's numbers.
- **A day whose checks are spent.** Busy traffic can spend them, and so can the ring itself: two accounts that are a lobby's only devices
  spend about 79 checks a match while playing honestly, and paid in full. Spent but not resting, the server still re-checks close calls
  on the match's row. That corrects a lie that lifts a pick to the top (the probe's first try showed it), but not one that sinks others'
  picks.

Probe D1 (`probes/probe-delta2.test.ts`): one blip, then the pair lies on every job inside the rest. All 8 of 8 rounds were scored on the
lie, with `auditMissed` at 9 and 0 strikes. The bystander's results read `ranked: true`, with no `unaudited`.

Fix: a device marked `unaudited` gets no more jobs this match. Add `&& !unauditedFor(this.r, h.id)` to `judgeDevices`' filter. Then
a pair's unchecked numbers score only the job that marked it, plus the first jobs together the draw leaves unaudited, as when the checks
are on. Where fewer than two unmarked devices remain, `judging()` is false, the host scores, and the match is unvouched. That is right:
nobody whose numbers can be checked is left. I ran the marks sim with this one line (1 seed; `probes/judge-marks-bench.out`). A blip
costs the same as without it: 14 of 30 and 14 of 60 players marked, against 14.5 and 13. A spent day cascades, though. Benched pairs leave
fewer devices, more pairs meet again, and more are marked: 30 of 30 (20 without the fix) and 32 of 60 (21). Past that point the host
scores and the match is unvouched, which is round 2's whole-match cost, for mid-size lobbies on a spent day.

So consider a narrower rule: bench a device at its second unchecked job this match, the way two strikes bench it. A colluding pair is
together job after job, so every job of theirs is a forced audit and they reach two misses at once. An honest device in a big lobby judges
2 to 5 jobs, and few of them are audited, so it rarely reaches two. Measure that rule with the same probe before choosing. Either way, add D1
as a test.

## Shoulds

**S1. A blip, or a spent day, still costs many honest players. The notes say two.**
Every audit drawn during a rest or a spent day marks its pair, and the pair rule draws one for every pair that meets again. The sim
(`probes/judge-marks.ts`) uses `judge-audits.ts`'s match with honest devices, 80 agreed jobs and 2 seeds. "Spent" means every audit is
refused. "Blip" means the first audit after the 10th job gets no answer.

| Devices | Day spent: players marked (audits missed) | One blip: players marked | With M1's one-line fix (1 seed): spent / blip |
| --- | --- | --- | --- |
| 6 phones | 6 of 6 (68) | 6 of 6 | |
| 10 phones | 10 of 10 (47) | 9.5 of 10 | |
| 30 phones | 20 of 30 (19.5) | 14.5 of 30 | 30 of 30 / 14 of 30 |
| 60 phones | 21 of 60 (14.5) | 13 of 60 | 32 of 60 / 14 of 60 |
| 5 computers, 35 phones | 18.5 of 40 (40.5) | 11 of 40 | |

The sim's rounds are short, because people get no time to pick after the first round (`stageRounds: []`). So 30 jobs fall inside one
5-minute rest, where real rounds of 25 to 30 s fit about 10. A real blip therefore marks roughly a third of the "one blip" column in a big
lobby, which is several players rather than two, and still everyone in a small one. The "day spent" column doesn't depend on time.

Fix:
- Correct the decision note (line 5) and the PR body. A blip marks every pair audited in the next 5 minutes, and a spent day marks about
  a third of a big lobby and all of a small one.
- To cut a blip's cost, take round 2's second option for the rest only. An audit drawn during a rest is kept as owed and made when the
  rest ends, for blame only, since the job's numbers have already scored. Only an audit still unmade at the match's end fails closed.
  Then a blip the server recovers from costs nobody.
- A spent day has no cheap fix besides a bigger slice of the day's searches. Eric's budget call should see this table.

**S2. A dispute with no verdict still unvouches the whole match.**
`fallback` (`lobby.ts:4445`) unvouches every player. During a rest with a third device present, `dispute` skips the server
(`lobby.ts:4419`), so a referee that doesn't answer within `refereeWaitMs`, or that matches neither judge, unvouches the match. Probe D3
shows one blip followed by one silent referee: `unvouched` "two judges disagreed with no verdict", which costs every player their pay.
Outside a rest, one failed verdict does the same. That behavior is older than this PR, but it's the same "one blip costs 100" that S1
set out to remove, and `fallback` is one device's word exactly as `useAlone` is.

Fix: where audits are due, `fallback` fails closed for the job's devices (`unaudit([a, b, ref])`) rather than unvouching everyone, the
way `useAlone` now does. Keep `unvouch` for friends' lobbies and lobbies without a server. Also consider asking for the verdict during a
rest whenever the server is on (`this.serverOn`), referee or not. Verdicts count on the match's row, not the checks' row, so the rest's
purpose (one 14 s wait per hung container) costs one wait per dispute, which is the trade the no-referee case already makes.

## Nits

- **N1.** Two mutations of what this round promises survive. First, `ranked()` reading `unaudited` again, so that one marked player
  unranks the whole match (`lobby.ts:4973`). The S1 test replaces `ranked()` by hand, so it can't see this, and it is the exact regression
  this round removed. It would be invisible until `MODE_RANKS_LIVE.crowd` is on. Second, a majority's missed audit marking only one judge
  (`t.judges` in place of the majority pair, `lobby.ts:4244`): no test covers a missed audit on a two-of-three job. Add one assertion
  each, the first through `humanResults()` without the override.
- **N2.** "3 to 5 for a ring of 5" (`settings.ts:3777`; the decision note, line 11; the PR body) doesn't match the table's own 4.7 alone,
  5.3 among 25 phones and 3.0 among 55. Write "3 to 5.3", or "about 3 to 5 (5.3 among 25 phones)".
- **N3.** The ring harness and the sim give people no time to pick after the first round (the round's deadline is its start). Only round
  1's job carries people's picks, so the M1 test's `quiet(worst)` lie touches no pick after that round, and a rest spans 30 sim jobs,
  where a real rest spans about 10. That's fine for counting draws. Say it in `judges-ring.ts`, so nobody uses the harness to measure a
  lie's points or anything timed.
- **N4.** During a rest with no third device, every dispute now waits up to `SERVER_WAIT_MS` on a server that just failed. A griefer who
  disagrees every round in a 2-device lobby adds about 14 s a round until struck out (2 strikes). This is fine as a trade. Note it in
  engine.md's rest sentence ("costs one wait").
- **N5.** `docs/internal/handbook.md:661` (from `faq-content.ts:1328`) lists what pays as a solo game online, and an unchecked judge's
  result isn't on the list. The Handbook is internal only.
- **N6.** A judge that resigns while its job is still open has its result queued and written at once. The `useAlone` mark that may follow
  15 s later misses its pay and the `lobby.unaudited` count. The result is a loss, so the cost is negligible.

## Mutations (`probes/mutate-delta2.py`, results in `probes/mutate-delta2.out`)

| Mutation | Result |
| --- | --- |
| M1 off; the answerer only; the silent one only; on `auto` with no server set up | all caught (`judges-audit.test.ts`, M1) |
| an audit's null marking nobody | caught (`judges-audit.test.ts`) |
| `unauditedFor` by seat only (not another seat of the account) | caught (`match-end-save.test.ts`) |
| `rankedFor`, the results message, the pay cap, the rank write ignoring `unaudited` | all caught |
| the counter counting everyone once anyone is marked | caught (`match-end-save.test.ts`) |
| a dispute during a rest with no verdict (round 2's rule) | caught (S1's dispute test) |
| N2: a D1 error a refusal again (engine.ts catch; serverScoreAt) | both caught (`engine-server.test.ts`) |
| N3: no late partner recorded | caught (N3's test) |
| N1: `noLone` never set | caught (N1's test) |
| **`ranked()` whole match again** | **survives (N1)** |
| **a majority's missed audit marking one judge** | **survives (N1)** |
| a verdict during a rest even with a referee | survives (a design choice; S2 proposes it) |
| gone partners recorded as late too | survives (harmless: `lateGone` clears them) |
| `unaudit` overwriting the first reason | survives (harmless: the reason is a log line) |

16 of 21 are caught. The raw output is in `probes/mutate-delta2.out`.

## Probes

Copy `probes/probe-delta2.test.ts` and `probes/probe-harness3.ts` into `packages/server/test/` and run
`npx vitest run packages/server/test/probe-delta2.test.ts`. Each test asserts the behavior this review argues for, so a failure is a
finding as the code stands. `probe-harness3.ts` is `judges-ring.ts` with bystanders, people who never send a speed check and so never
judge. Run `npx tsx probes/judge-marks.ts 2` from the repo root for S1's table, and
`probes/judge-marks-bench.ts` (its header says how) for the fix's column.

| Test | Finding | Today |
| --- | --- | --- |
| D1: a pair marked once keeps scoring | M1 | fails: 8 of 8 rounds on the lie; the bystander ranked, not unaudited |
| D2: the day's checks spent, 6 honest phones | S1 | fails: 4 of 6 marked in 24 rounds |
| D3: a silent referee during a rest | S2 | fails: the whole match unvouched |
