# Delta review 4 of #1194 (the fixes for delta review 3's M1 and M2)

Branch `claude/online-audit-fixes`, the delta `42e0dea5..fd35053b` only. Full lane, read-only on the branch. I read CLAUDE.md, round 4's
review (`review/online-audit-fixes-delta3`, `review.md`), `docs/decisions/2026-12-03-judges-delta3-fixes.md` and the PR body's "Delta review
3 fixes", then the whole delta, following each new path into `engine/server.mjs`, `verdictBoard`, `blameJudge`, the runner's `scoredFrom` and
fair play's crowd adapter. The touched tests pass on the head: 202 in the nine touched server files, 11 in chess `judge.test.ts`, and the
server typecheck. I wrote four probe files (8 tests, `probes/`). Each asserts what this review argues for, so a failure is a finding as the
code stands. P1 to P5 also run on `42e0dea5`, where all five pass.

## Verdict: FIX

M1 and M2 are fixed where round 4 found them. Requests over 8 moves go in groups, a 400 fails its job closed with no rest, an owed audit
gets two tries, a failed verdict goes to the third device first, and the fallback's draw is random. But the way M1's request was trimmed
opens a new hole (B1). `verdictMoves` no longer names a move a report lists outside the job's own set, while the report's board still
carries it, and `verdictBoard` fills every move the server wasn't asked about from a judge's board. A modified app's inflated extra move then
rides into the verdict. In a lobby with no third device, its honest partner is struck instead of it (P1 about half the time, P2 every time
it answers first). A ring's inflated move passes every audit and becomes fair play's "best" for everyone on that board (P5). The same
probes pass before this delta. Separately, the timing claims hold only for an idle container. The container is one queue for every lobby,
so a 3-group request fails its 12 s when the lobby's own owed audit or another lobby's groups interleave (M1, T1 and T2). That's a timeout,
so the lobby rests and owes it.

## The questions

1. **Are M1 and M2 fixed at the cause?** The request size is (`serverJudgeAt`, `judgeGroups`, `mergeGroups`), and so is the 400 (`rejected`
   skips the rest; `audited` and `owedScored` fail closed; `owedMissed` caps tries, a lost ask included). The cause the fixer named, fakes
   that answered any number of moves, is fixed: one fake, `movesMax` pinned to `server.mjs`. M2 is fixed for a verdict that fails fast
   (refused, rejected, empty): `noVerdict` hands it to the third device in its window. A verdict that times out comes at 12 to 14 s, past
   the 5 s window, so it falls back at once, as before. By then the third device has had its 14 s, so that's fair.
2. **Can a dishonest device still score a lie or switch checks off?** Yes. B1 is new: an honest partner struck, and a ring's lie past
   the audit. Grouping: a modified app can make every verdict it's in 3 groups at no cost where no third device is out (P6, m1). Under
   load that's a timeout and a 5-minute rest (M1). The anchor is chosen by the first judge, who can be the liar (n3; low impact).
   Refusals: a report can no longer cause a 400. Owed tries: sound (below). The referee: sound. The random draw: `Math.random` in
   production (`judgeRng` is set only by tests), so a liar wins the fallback half the time. But the judge with fewer strikes wins first,
   so after B1 strikes the honest partner once, the liar wins every fallback after it.
3. **Does grouping count once against the day's budget?** Yes. `serverJudgeAt` takes the budget once (`engine.ts:254`), and
   `engine-server.test.ts` checks it. But one count can cost up to three full searches of container time (m1).
4. **Do the timing numbers fit the lobby's 14 s wait?** On an idle container, yes: 3 groups take about 7.8 s. On the shared queue they don't
   (M1). T1: after a rest, the owed audit (3 groups, sent as the round locks, at full nodes) and that round's 3-group audit interleave, and
   both run out of their 12 s. T2: two lobbies' 3-group verdicts at once both fail.
5. **Does the shared fake match the container?** For the 8-move rule, the split and the 400, yes. It has no clock or queue: every group is
   answered at once, so no judges test or sim can see M1 (m2). It also doesn't model a position Stockfish refuses, and its numbers never
   differ between searches, so the anchor shift is always 0 outside `engine-server.test.ts`.
6. **Do the docs match the code?** For the mechanics, yes. Three claims don't hold. "Its numbers for those moves score nobody"
   (`judge.ts:387`, note line 24) is false for blame and fair play (B1). "At most about 7.5 s, inside the lobby's 14 s" (engine.md, the note,
   the PR body) is true only on an idle container (M1). N3's "about one more search, 2.5 s" (engine.md:87, note line 74) is now up to three
   searches, and both requests can fail (T1).

## Blocker

**B1. A report's moves outside the request still ride into the verdict, so a liar's inflated move gets its honest partner struck and passes
every audit.**

`verdictMoves` (`packages/chess/src/judge.ts:395`) now names only each report's top 8 (`judgeCandidates`), the picks, escapes, offers and each
board's best and bots' picks. A report's other moves, anything in `extra`, are no longer asked. But `baseBoard` still puts every legal move a
report lists into the board's `expectedAfter`. `verdictBoard` (`judge.ts:418`) then fills every move the server wasn't asked about from the
template board (the first judge's in a verdict, `lobby.ts:4667`; the lone judge's in a late answer's spot check, `lobby.ts:4612`; the pair's
agreed board in an audit). `boardLosses` measures every loss from the highest number on a board, so one inflated move moves every loss.
Before this delta that move was asked, and the server's number replaced it.

- **P1, a dispute with no third device** (2 devices and a bystander). The liar's numbers are honest. It adds one more legal move to `extra`,
  scored 0.99 (its truth is 0.37). They disagree on that move, so the verdict is asked, without it. When the liar is the job's first judge
  (`t.judges[0]`, about half the time), the verdict's template is its board. Its losses then match the verdict, and the honest partner's
  are 32.5 points off. Result: **the honest partner is struck, the liar isn't, and the board scores with the phantom at 0.99.** On `42e0dea5`
  the phantom is asked, and the liar is struck.
- **P2, a late answer's spot check** (no third device). The liar answers at once, which any modified app can do. The grace passes, and
  the lone check's verdict takes the phantom from the liar's board, so the liar passes. The honest answer then comes late. The spot
  check's request (`lobby.ts:4780`, which names no report) leaves the phantom out, and its template is the lone judge's board. **The honest
  partner is struck every time** ("late answer's dispute … 32.5 points off"). Two such jobs bench it (`JUDGES.strikes` 2), and each strike
  goes on its account's fair-play record. On `42e0dea5` the liar is struck.
- **P3 and P5, a ring's audit.** Both judges add the same phantom at 1.00. The audit (`auditShare` 1) leaves it out, passes, and the board
  keeps the phantom. Points are untouched, because `moveLosses` reads only picks. But the runner's `scored` (`runner.ts:1116`) lists every
  move on the board, and fair play's crowd adapter reads it (`adapters.ts:51`, `:85`). So the bystander's fair-play move reads `best` = the
  phantom, `bestExp` 1, `near` 3 (was 2), `gap` 0 (was 1.09), and `top` led by the phantom. A hard find made to look easy is how a ring hides
  its own engine picks. Pair audits exist for this ring. On `42e0dea5` the audit replaced the phantom with 0.37, and the record was clean.
- **P4, the rule that broke:** every move a board carries must be in its request, because `verdictBoard` takes the rest from a judge. On the
  head the boards carry 11 moves and the request names 10.

`judge.test.ts:127-133` asserts the request leaves the padding out, and nothing checks the board, so the tests pass. The note's line 24
and `judge.ts:387` say those numbers "score nobody". They do score blame and fair play.

**Fix (the cause: two lists of a job's moves, one for the board and one for the request, that this delta let differ):**
- Make one list. A function such as `jobMoves(job, report)` would hold the picks, escapes and offers, the report's top `botCandidateMoves`
  as the bots see them (`judgeCandidates`), and its bots' picks, with and without the look. `baseBoard` keeps only those in
  `expectedAfter` and drops any other move a report lists, as junk. Then padding neither starts a dispute nor rides into a board, and
  `verdictMoves` names every move a board can carry. An honest plain report lists nothing else, so its board doesn't change. A boss
  power's allowed search (`judgeCandidates`' `extra` branch) lists every allowed move. Those beyond the top 8 would leave the board, and
  fair play's `scored` with them. That's the engine lane's call, and the request stays bounded either way.
- `verdictBoard` takes from the template only the picks and bots' picks the server left out (it answers them all today), and never above
  the server's best.
- Make P1 to P5 tests, and change `judge.test.ts:127-133` to check that the board drops the padding too.

## Major

**M1. The timing fits only an idle container. On its one queue, a 3-group request runs out of its 12 s, and that's a timeout: a 5-minute
rest and an owed audit.**

`engine/server.mjs` searches one at a time for every lobby (`serial`). `serverJudgeAt` (`engine.ts:257`) sends its groups one after another
within 12 s of the first, so another request's searches queue between them. Probe T1 runs `serverJudgeAt` on a fake container with that
queue, 0.1 s plus 2.5 s per 2M nodes a search, on vitest's clock.

- **T1.** After a rest, the owed audit goes as the round locks (`lobby.ts:3574`), at full nodes, because `boards` is counted before the
  round's jobs exist (`askServer`, `lobby.ts:4493`). Now it can be 3 groups. The round's own 3-group audit is asked 1 s later. They
  interleave, finishing at 2.6, 5.2, 7.8, 10.4, 13 and 15.6 s, and **both return null**: the owed audit's last group is cut at 12 s, the
  round's at 13 s. Both are timeouts (`rejected` stays false), so the lobby rests 5 minutes, owes the round's audit and spends a try on
  the owed one. After the next rest it happens again. It's round 4's loop in milder form: it ends after `owedTries`, then both pairs are
  marked.
- **T2.** Two lobbies' 3-group verdicts at the same moment both return null, so both lobbies rest, and both disputes fall back.
  2-group requests need 3 or more other searches in between before they fail. A 3-group request fails with 2. Solo re-checks and the
  Hidden Boss's phase 2 share `engine-1` too.
- How often: honest requests need 3 groups up to 3% of the time (the note's table). A modified app makes every verdict it's in 3 groups,
  unpunished, where no third device is out (P6, m1).

The note's "wait added" table counts 2.5 s a group on an idle container. engine.md ("at most about 7.5 s, inside the lobby's 14 s") and the
PR body say the same.

**Fix:**
- Bound one request's container time well under half the deadline, so two grouped requests fit in 12 s. For example, any split request
  shares about 1.5 searches' nodes (`groupNodes(nodes, g) = nodes × 1.5 / g` for g ≥ 2), or `fullGroups` 1.
- Send the owed audit after the round's judging settles, or at the per-board node count, so it never queues ahead of the round's audit
  (N3).
- Send a request's groups together, so nothing interleaves inside one request, and of two only one can fail.
- Give the shared fake a clock (m2), make T1 and T2 tests, and correct engine.md, the note and N3's line.

## Minor

**m1. One count, up to three searches; and a free dispute that takes all three.** `serverJudgeAt` counts a request once against the day's
budget, but up to `fullGroups` groups search at full nodes. The note's "0.03 to 0.36 more searches a request" is the honest average.
**P6:** in a lobby with no third device, a modified app reports the true best and seven other moves, all with honest numbers. They
disagree (other moves, other bots' picks), so a verdict is asked. It's 16 moves, which is 3 groups, about 7.8 s and three searches'
cost. Both are at a tie on distance, so **nobody is struck**, and the job can be judged this way every round. On the tie, the bots' picks
follow the first judge (`closer`, `lobby.ts:4675`). In P6 that's the liar's, from its own candidate list. That tie-break is older than this
PR (before, this verdict was a 400 and the fallback picked the liar by its reported speed), but it now goes through as a plain verdict.
**Fix:** say the worst case (three searches a count) in engine.md and ops.md, or count each full-node group past the first (the ops lane's
call). For the tie, give the bots' picks to neither judge: draw them from the verdict's own numbers (`judgeBotPicks` on the server's top),
or strike neither and use the judge with the honest partner's list. That's the engine lane's call.

**m2. The shared fake still has no clock.** `engine-fake.ts` answers every group of every request at once, so a request can't run out of
time, and no request can wait behind another lobby's. That's the same kind of gap as round 4's M1, one level down: a container rule the
fakes don't hold. **Fix:** let `serveAll` model one queue, each search costing time by its nodes, and `serverJudgeAt`'s 12 s across
groups, at least in one judges test. Or keep T1 and T2 beside `engine-server.test.ts`, which drives the real `serverJudgeAt`.

## Nits

- **n1.** The note (line 24), `judge.ts:387` and engine.md say a padded report "can't set the size" and its other numbers "score nobody".
  The first is true. The second is false for blame and fair play (B1). Correct them with B1's fix.
- **n2.** N3's line (engine.md:87, the note's line 74) says the first audited round after a rest waits "about one more search, 2.5 s". The
  owed audit can now be 3 groups at full nodes, and T1 shows both can fail.
- **n3.** A verdict's anchor is the first judge's best (`lobby.ts:4533`), and that judge can be the liar. Any move in every group works as
  an anchor, but a move both boards carry, such as the first of their shared top moves, would keep the choice out of a liar's hands. The
  impact is small: the shift only corrects search noise between groups.

## What holds

- `owedMissed`: a lost ask (60 s) and a null both count as a try. At `owedTries` the audit fails closed for its pair alone, with no second
  `uncheck` (`owed: true`), and the next is asked. A refused or rejected owed audit fails closed at once. A stray `owed:` answer after
  the entry is gone falls through harmlessly.
- `rejected` is only the container's 400 or a position never sent. A timeout or a 5xx still rests. `serve` passes it only with no moves.
- `judgeGroups` and `groupNodes` hold to 8 moves a group, the anchor in each, near-equal shares, and at most three searches' nodes.
  `mergeGroups` skips the anchor in later groups and clamps to 0 to 1.
- `noVerdict` hands a fast-failing verdict to the third device for `refereeWaitMs` from when it was asked. Its answer settles the job two
  of three, matching neither falls back, and silence falls back at the window's end (`judgeTick`).
- The fallback's tie-break is `jrng`, which is `Math.random` in production, never a reported speed.

## Probes

Copy `probes/*.test.ts` into `packages/server/test/` and run `npx vitest run packages/server/test/probe-delta4*.test.ts`. The console lines
on the head are in `probes/head.out`, and P1 to P5 on `42e0dea5` (all passing) are in `probes/before.out`.

| Test | Finding | Head | 42e0dea5 |
| --- | --- | --- | --- |
| P1: a dispute, no third device, one inflated move in `extra` | B1 | fails: the honest partner struck, the phantom on the board | passes |
| P2: a late answer's spot check, no third device | B1 | fails: the honest late partner struck | passes |
| P3: a ring's audit, the same phantom in both | B1 | fails: not asked, kept at 1.00 | passes |
| P4: every move a board carries is asked | B1 | fails: 11 carried, 10 asked | passes |
| P5: the bystander's fair-play move after a ring's audit | B1 | fails: `best` the phantom, `gap` 0 | passes |
| T1: an owed 3-group audit and the round's 3-group audit on one queue | M1 | fails: both null | (no split) |
| T2: two lobbies' 3-group verdicts at once | M1 | fails: both null | (no split) |
| P6: honest numbers on a different top 8 | m1 | fails: 3 groups, nobody struck, the liar's bots | (a 400) |
