# Delta review 5 of #1194 (round 6: the fixes for delta review 4)

Branch `claude/online-audit-fixes`, the delta `fd35053b..121fa66c` only. Full lane, read-only on the branch. I read CLAUDE.md, the common
rules, delta review 4 (`review/online-audit-fixes-delta4`), round 6's brief, `docs/decisions/2026-12-03-judges-delta4-fixes.md`,
engine.md and ops.md, then the whole delta, following `jobMoves`, `verdictBoard` and `verdictBots` into every lobby path that asks the
engine server (verdict, audit, owed audit, lone check, late spot check, re-check).

On the head: the typecheck passes (all eight projects, `packages/sim/scripts` included). The five touched test files pass: 113 tests
(`judges-audit`, `engine-queue`, `engine-server`, `judges`, chess `judge`). `judge-marks.ts` runs (1 seed): the longest timed request
took 4.05 s, and none ran over 12 s. Two mutations are caught: dropping `baseBoard`'s filter fails 5 tests, and removing `payOwed`'s
wait for the round fails T1.

## Verdict: SHIP (the delta)

Round 6 fixes B1, M1, m1 and m2 at their causes, and nothing in the delta opens a new hole. n1 and n2 are corrected in the docs. n3 (the
anchor) wasn't done or recorded (A1, a nit). Separately, I found a gap in this PR's audits that is older than this round (O1, major): an
audit asks the server only about the moves the pair named, so a ring that leaves the true best out of its top 8 passes every audit. It
fails the same way on `fd35053b` and `42e0dea5`. The director should decide whether it goes in a round 7 of #1194 or a follow-up before
launch. Everything round 6 changed holds.

## 1. Delta review 4's findings, and its probes on the new head

The old probes run as written: P4, P5, T1 and T2 pass, and P1, P2, P3 and P6 fail (`probes/delta4-probes-on-head.out`). Each failure is an
assertion about the old fix's shape, not about safety. Round 6 fixed B1 by dropping padding rather than asking the server about it, and
it fixed m1 by bounding the cost rather than the number of groups. I reran the same four scenarios with only those shape assertions
replaced by the safety ones (R1 to R3, R6), and all four pass:

| Old probe | Why it fails now | Same scenario, safety asserted | Head |
| --- | --- | --- | --- |
| P1 | expects a verdict; the dropped phantom leaves the boards agreeing (`agreed`) | R1: partner 0 strikes, phantom on no board or request | passes |
| P2 | expects a `late:` spot check; the late answer matches the dropped board | R2: late partner 0 strikes, phantom off the lone verdict | passes |
| P3 | expects the phantom asked and scored at its truth | R3: the scored board is the server's and carries no phantom | passes |
| P6 | expects fewer than 3 groups; by design it's 3 groups at 1M each | R6: 0 strikes, 3M nodes in all, 4.05 s, bots not the liar's | passes |

- **B1: fixed at the cause.** `baseBoard` keeps only `movesOf(job, …)` (`judge.ts:256`), the same function `jobMoves` (`judge.ts:400`)
  builds on. For a report that holds together, `jobMoves` gives exactly the set `baseBoard` keeps: the same candidates, bots' picks and
  plain picks. `verdictMoves` (`judge.ts:418`) also adds every key each board carries, so P4 holds by construction. `verdictBoard`
  takes only picks and bots' picks from the template, capped at the server's best, so even a board that somehow carried more couldn't
  put a number into a verdict. The new `judge.test.ts` check covers both the board and the request.
- **M1: fixed.** The groups share `splitSearches` 1.5 (`judges.ts:331`) and go out together (`engine.ts`, `Promise.all`), each with
  `requestMs` from that moment. A split request takes 100 ms × g + 3.75 s, so about 4 s, and stays under 6 s up to 22 groups (155 moves).
  The owed audit now waits until the round's scores are in (`payOwed`'s `scoreRequest` check, called from `applyScores`), and an answer
  that arrives mid-round doesn't start the next one. T1 and T2 are tests at both levels (`engine-queue.test.ts` with the real
  `serverJudgeAt`, and the lobby-level T1).
- **m1: fixed for disputes.** A verdict that strikes nobody draws its bots from its own numbers (`verdictBots`, `lobby.ts:4689`). In R6
  they equal the honest judge's bots, as they should. engine.md and ops.md give the worst case as 1.5 searches a count. The same cause
  is still open for audits (O1).
- **m2: fixed.** `engine-fake.ts` has one queue (`ContainerQueue`), a cost per search by nodes, `requestMs` from when a request is sent,
  and answers delivered at the container's time. The judges harnesses, `judges-ring.ts` and `judge-marks.ts` all use it. The lesson is
  one rule in `.claude/LESSONS.md` with its story in `docs/history/lessons.md`.
- **n1, n2: fixed** in `judge.ts`'s docs and engine.md ("Owed audits are asked only between rounds"). **n3: not done** (A1).

## 2. What round 6 broke or opened

Nothing that I found. What I checked:

- **The one list.** An honest report lists nothing outside its job moves, so honest boards are unchanged (`judgedBoard(j, padded)`
  equals the honest board). The boss-power branch keeps every allowed move. That's bounded by the job's `allowed`, never by a report, and
  the call is recorded. Replies of dropped moves are dropped too (`repliesFrom([top, extra])`). `deepTargets` builds on the filtered
  base.
- **`verdictBoard`.** Every caller passes the template it later uses to `verdictMoves` (dispute: both boards; audit and owed: the pair;
  lone: `plainOf` of the same board; spot check: both). So the server answers every move, and the template fills nothing in practice. The
  re-check path uses `applyRecheck`, so its board isn't trimmed. Mates still come from the template, but they feed only the Last Stand's
  "mate in" line. That's older than this PR and not a score.
- **`verdictBots`.** It sets `allowed` to the verdict's moves, so every bot pick is scored. Its random moves (`botRandomMoveChance`
  0.02) are then drawn from the verdict's moves rather than from every legal move, a negligible shift. It returns no `plainBots`, and the
  board keeps `swapped` only when both looks matched, as before.
- **The queue.** Sending all groups at once means a request whose last group misses 12 s has already spent the earlier groups' time.
  Under overload the rest (`serverRestMs`) drains the queue, as before.
- **Owed audits between rounds.** The first owed audit now goes one scoring later than before. After the last round it still has the
  reveal before `finishMatch`. In the sim, the marks are unchanged from round 5.
- **The fake's clock** answers at the container's time and runs the lobby's alarms on the way. That's closer to production. Failure
  modes (`none`, `refused`, `rejected`) still answer at once, which only makes those tests stricter.

## 3. `judge-marks.ts`

It builds and runs. `fullGroups` is gone from the code. The only mention left is in the older delta-3 decision note, which is history.
The typecheck covers it (`packages/sim/tsconfig.json` includes `scripts`), and one seed ran clean (`probes/judge-marks-1-seed.out`).

## Major (older than this round)

**O1. An audit asks the server only about the moves the pair named, so a ring that leaves the true best out of its top 8 passes every
audit. The ring sets the board's best, which lowers everyone's loss on that board, and the bots pick from its list.**

`accept` asks `verdictMoves` of the pair's reports (`lobby.ts:4265`). `audited` builds the verdict on the agreed board
(`lobby.ts:4708`), whose bots come from the ring's list (`lobby.ts:4724`). If nobody picked the true best, the server never scores it.
The verdict's best is then the best of the ring's moves, the ring's losses match, and the distance is about 0. `verdictBots` (the m1
fix) runs only for disputes.

- **O1** (probe): both ring devices report honest numbers on the 4th to 11th best moves, with their picks and bots scored. The audit asks
  9 moves, none of them the true best `a2a4`. It passes (`auditFailed` 0, no strikes). The scored board's best is `g2g4`, 10.9 points
  under `a2a4`, so every pick's loss on that board shrinks by up to 10.9 points. The bots pick from the ring's list. Pair audits
  (`pairAudits`) make every job of the pair an audit, and every one passes. This is the case the audits exist for: two accounts on one
  modified app.
- **O2**, the same lie from one fast device with a late partner: the lone check (`lobby.ts:4758`) scores the round on its list (best
  `g2g4`). The late answer's spot check then strikes it, 10.9 points off. So a lone liar is limited by strikes (2 bench it), but the round
  it scored stands, and a gap under `blameMargin` (4) goes unpunished.
- O1 and O2 give the same results on `fd35053b` and `42e0dea5` (`probes/fd35053b.out`, `probes/42e0dea5.out`), so this isn't from
  round 6. At its cause, it's m1's other half: nothing checks that a report's top 8 is the position's top 8 unless an honest device's
  list is in the same request.

**Fix (the engine lane's call; its cost is the ops lane's):**
- (a) Audits, owed audits and lone checks name every legal move the job allows, which the job bounds (often 20 to 40 moves: 3 to 6
  groups sharing 1.5 searches, about 4 to 4.4 s). The scored board then takes its bots from the verdict's own numbers whenever the
  template's best isn't the verdict's best (`verdictBots`, as disputes do). The ring then gains nothing, and no strike is needed. The
  cost: every audited round becomes a split request, about 1.4 s more, and 1.5 searches of container time instead of 1.
- (b) Or the container gains an unrestricted search for the position's best (today `server.mjs` answers 400 to an empty move list),
  added to each audit: one more search each.
- Make O1 and O2 tests. engine.md's "many judges" should say what an audit can and can't see either way.

## Nit

**A1 (n3, carried).** A verdict's anchor is still the first judge's best (`askVerdict`, `lobby.ts:4539`; the same choice at 4213, 4265,
4313 and 4789). The round 6 brief asked for "a move both boards carry", and neither the note nor the PR body says it was left. In A1,
the liar is the first judge and reports honest numbers with a poor move first. The anchor is that move (`g1h3`), which the honest board
doesn't carry. The impact is still small: the anchor only moves the later groups' numbers by search noise. Fix: anchor on the first move
both boards carry, highest first, or record why it was left.

## Probes

Copy `probes/probe-delta5.test.ts` into `packages/server/test/` and run `npx vitest run packages/server/test/probe-delta5.test.ts`.
R1 to R3 and R6 are delta 4's P1 to P3 and P6 with the safety assertions. O1, O2 and A1 assert what this review argues for.

| Test | Finding | Head `121fa66c` | `fd35053b` | `42e0dea5` |
| --- | --- | --- | --- | --- |
| R1: padded liar first, no third device | B1 | passes | fails: the phantom on the board at 0.99 | fails on "dropped" only: asked, scored at its truth |
| R2: padded lone judge, late honest partner | B1 | passes | fails: the phantom on the lone verdict at 0.99 | fails on "dropped" only: asked |
| R3: a ring padding the same phantom, audited | B1 | passes | fails: kept at 1.00 | fails on "dropped" only: scored at its truth |
| R6: honest numbers on a different top 8 | m1 | passes | fails: the liar's bots | (no clock in that harness) |
| O1: a ring leaving the true best out, audited | O1 | fails: best `g2g4`, the ring's bots | fails, the same | fails, the same |
| O2: the same lie, lone check, late partner | O1 | fails: the round scored on `g2g4` (liar struck later) | fails, the same | fails, the same |
| A1: the verdict's anchor on both boards | n3 | fails: `g1h3`, the liar's alone | fails, the same | passes (no groups then) |

R1 to R3 assert round 6's design (padding dropped), so on `42e0dea5`, which asked about the phantom and scored it at its truth (safe, but
the request's size was then the report's: delta 3's M1), they fail on that assertion alone.

Outputs: `probes/head.out`, `probes/fd35053b.out`, `probes/42e0dea5.out`, delta 4's probes on the head in
`probes/delta4-probes-on-head.out`, and the touched tests' lines in `probes/touched-tests.out`.
