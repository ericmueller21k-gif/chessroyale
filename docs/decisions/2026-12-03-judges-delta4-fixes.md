# The judges after #1194's delta review 4 (Dec 3, 2026)

The review: `review/online-audit-fixes-delta4` (`REVIEW.md`, its probes in `probes/`). The director's calls:
`notes/briefs/online-fixes-round6.md` on `claude/director-notes`. Full lane.

## B1: one list of a job's moves

**The cause:** a judge's board (`baseBoard`) and the request sent to check it (`verdictMoves`) were two lists of the job's moves. Round 5
trimmed the request and left the board, so a padded move a report listed stayed on its board but wasn't asked, and `verdictBoard` filled it
from the first judge's board. A liar's inflated move got its honest partner struck, and a ring's passed every audit into fair play's record.

**The fix:** one function, `jobMoves(job, report)` in `packages/chess/src/judge.ts`. It lists the job's picks, the escapes and offers its boss
power adds, the report's top 8 as the bots see them (`judgeCandidates`), and its bots' picks, with and without the look past the Saw Swap.
- `baseBoard` keeps only those moves and drops any other move a report lists as junk. An honest report lists nothing else, so its board
  is unchanged (a test).
- `verdictMoves` names each report's job moves and every move each board carries, so a request with no reports (a late answer's spot
  check) names them too.
- `verdictBoard` takes from a judge's board only a pick or a bot's pick the server left out, never above the server's best. The server
  answers every move it's asked, so in practice it takes nothing.

So padding starts no dispute, sets no request's size and reaches no verdict, audit or fair-play record.

**The engine lane's call, a boss power's allowed search:** when a boss power left none of the top moves open, the device searches every
allowed move, and the bots pick from all of them. `jobMoves` keeps them all, not only the best 8. The job's `allowed` list bounds them, never
a report, so the request stays bounded. Fair play's record and the bots then see the same moves the device searched.

## M1: requests that fit the shared queue

The container searches one at a time for every lobby (`engine/server.mjs`, `serial`), and a request has 12 s from when it's sent, its wait
in that queue included. Round 5's split sent a request's groups one after another, each at the full 2M nodes: 3 groups took about 7.8 s,
and two such requests at once both ran out. A timeout rests the lobby 5 minutes and owes the audit.

- **The bound (my pick):** a split request's groups share `ENGINE_SERVER.splitSearches` (1.5) searches' nodes: 2 groups at 1.5M each,
  3 at 1M. A split request takes about 4 s of the container (4.05 s for 3 groups, 3.95 s for 2), against 2.6 s for one search. Two at once
  both fit (the second ends at 8.1 s). A third behind them runs out (12.15 s). I picked 1.5 over 1 (`fullGroups` 1, all groups sharing one
  search) for accuracy, since both fit two requests in 12 s. **The measure** (`packages/sim/scripts/group-nodes.ts`, 12 positions from the
  opening library, the full-network Stockfish, 7 moves each against the anchor): how far a move's loss moves from the 2M search's, in
  points.

  | Nodes | Median | 90th percentile | Worst |
  | --- | --- | --- | --- |
  | 250k (a device's search) | 1.20 | 8.50 | 18.05 |
  | 1.5M (2 groups) | 0.80 | 3.45 | 11.45 |
  | 1M (3 groups) | 1.15 | 5.20 | 15.50 |
  | 4M (twice the server's) | 0.80 | 4.10 | 6.70 |

  At 1.5M the numbers move about as far as the 2M search's own numbers are from a 4M search's. At 1M they move a little further, and only
  about 3% of requests need 3 groups.
- **Groups go together:** `serverJudgeAt` sends every group at once, each with 12 s from now. The container queues them back to back, so
  no other request's search lands between them. Of two requests at once, the first always finishes first.
- **Owed audits go between rounds:** `payOwed` asks only when no round is being scored. The first goes once a round's scores are in
  (`applyScores`), and the next as each is answered, while no round is being scored. Asked as the round locked, as before, an owed audit
  went on the container ahead of that round's own audit. With round 5's split, both could run out (T1). The match's last round can no
  longer pay an owed audit, since its scores end the match. That costs only a rest that ends inside the last round, and the audit fails
  closed for its pair alone.
- **The worst case a count costs** (m1): a request counts once against the day's budget and takes at most 1.5 searches of the container
  (was 3). engine.md and ops.md say so. ops.md also says what it means for capacity: one `engine-1` answers about four plain searches, or
  two split requests, in any 12 s, for every lobby at once.

## m2, the root cause of M1 not being seen: the fake had no clock

Round 5 gave every test one shared fake with the container's 8 moves, but it answered every group of every request at once. No request could
run out of time, and none could wait behind another lobby's. That's the same gap as round 4's, one level down: a container rule the fakes
didn't hold. Now `packages/server/test/engine-fake.ts` holds the container's clock:
- `ContainerQueue`: one queue, each search costing 0.1 s plus 2.5 s per 2M nodes (`engine-container.yml`'s measure).
- `onQueue`: a request's groups together at `serveNodes` and `groupNodes`, as `lobby-do.ts serve` sends them, with 12 s from when it was
  sent (`ENGINE_SERVER.requestMs`). Past that, the request is no answer in time (null, and the lobby rests).
- `serveAll(…, clock)` delivers each answer when the container would give it, moving the harness's clock on (its `advance`, which runs the
  lobby's alarms). An answer given early let the lobby chain its next request sooner than any container could answer. In the first run of
  the sim on the clock, owed audits then piled up on the queue and timed out, marking 5.5 of 6 players after a blip. That was the fake's
  artifact, and delivering at the right time fixed it.

The judges tests (`judges.test.ts`, `judges-audit.test.ts`, `judges-ring.ts`) and the judges' sim (`judge-marks.ts`) serve on it.
`engine-queue.test.ts` holds the real `serverJudgeAt` to the same queue (T1, T2, and three at once). The rule is in `.claude/LESSONS.md`
("A fake engine container with no limits, twice"), with its story in `docs/history/lessons.md`.

## m1: a verdict that strikes nobody

A modified app could report honest numbers on a different top 8 (the best kept first, then 7 bad moves). That starts a dispute, its
verdict strikes nobody, and its bots, picking from its own list, were used whenever it came out closer to the verdict. With real numbers,
which judge comes out closer under the margin is down to the search noise. **The engine lane's call:** a verdict that strikes nobody draws the bots' picks from its own
numbers (`verdictBots`: its best moves as the top 8, and a bot's random move drawn from its moves, so every pick is scored). It never uses
either device's list. A verdict that strikes a judge uses the other's, which is closer by `blameMargin` or more. This covers any verdict
that strikes nobody, not only an exact tie. With real numbers an exact tie never comes, so "the closer judge" was a coin flip under the
margin.

## Nits

- **n1:** `judge.ts` and engine.md no longer say a padded report's numbers "score nobody". With B1's fix, no board carries them.
- **n2:** N3's "about one more search, 2.5 s" (engine.md, round 5's note) is replaced: owed audits go between rounds.
- **n3:** the anchor is still the first judge's best. With one list, every move a board carries is asked, and every group carries the
  anchor, so the anchor only puts the groups on one scale. A liar choosing it can move the later groups only by that move's search noise
  between groups. I left it, as the review rated it low.

## Round 5's note, corrected

`2026-12-03-judges-delta3-fixes.md` said a padded report's other numbers "never scored anyone". They scored blame and fair play (B1). It said
the longest request is "about 7.5 s, inside the lobby's 14 s" and that the first audited round after a rest waits "about one more search,
2.5 s". Both held only on an idle container (M1).

## The sim, re-run on the clock

`npx tsx packages/sim/scripts/judge-marks.ts 2` (one run, 2 seeds, 80 jobs a match). The cells give players marked, matches unvouched (of 2)
and rounds the host scored.

| Devices | honest | blip | spent | down |
| --- | --- | --- | --- | --- |
| 6 phones | 0.0 of 6; 0; 0.0 | 0.0 of 6; 2; 26.0 | 6.0 of 6; 2; 67.5 | 6.0 of 6; 2; 67.5 |
| 10 phones | 0.0 of 10; 0; 0.0 | 0.0 of 10; 2; 13.0 | 9.5 of 10; 2; 57.5 | 9.5 of 10; 2; 57.5 |
| 30 phones | 0.0 of 30; 0; 0.0 | 0.0 of 30; 0; 0.0 | 23.5 of 30; 0; 0.0 | 23.5 of 30; 0; 0.0 |
| 60 phones | 0.0 of 60; 0; 0.0 | 0.0 of 60; 0; 0.0 | 23.0 of 60; 0; 0.0 | 23.0 of 60; 0; 0.0 |
| 5 computers, 35 phones | 0.0 of 40; 0; 0.0 | 0.0 of 40; 0; 0.0 | 25.5 of 40; 0; 0.0 | 25.5 of 40; 0; 0.0 |

The same as round 5's table in every cell. The first run on the clock (with answers delivered at once) marked 5.5 of 6 after a blip: the
fake's artifact, above. The short rounds' honest runs made 417 requests, 22 of them, all audits, in groups.

The judges' requests in timed rounds (an honest server). "Time" is on the container's queue from when the request is sent, the lobby's own
requests ahead of it included, but no other lobby's.

| Devices | People pick | Requests | Over 8 moves | 2 groups | 3 groups | 4+ groups | Most moves | Average time | Longest | Over 12 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 6 phones | random | 156 | 41 (26%) | 41 | 0 | 0 | 13 | 2.95 s | 3.95 s | 0 |
| 6 phones | best | 155 | 24 (15%) | 24 | 0 | 0 | 10 | 2.81 s | 3.95 s | 0 |
| 10 phones | random | 131 | 36 (27%) | 36 | 0 | 0 | 11 | 2.97 s | 3.95 s | 0 |
| 10 phones | best | 108 | 20 (19%) | 20 | 0 | 0 | 10 | 2.85 s | 3.95 s | 0 |
| 30 phones | random | 84 | 19 (23%) | 18 | 1 | 0 | 16 | 2.91 s | 4.05 s | 0 |
| 30 phones | best | 91 | 3 (3%) | 3 | 0 | 0 | 9 | 2.64 s | 3.95 s | 0 |
| 60 phones | random | 86 | 20 (23%) | 18 | 2 | 0 | 16 | 2.92 s | 4.05 s | 0 |
| 60 phones | best | 75 | 6 (8%) | 6 | 0 | 0 | 10 | 2.71 s | 3.95 s | 0 |
| 5 computers, 35 phones | random | 123 | 41 (33%) | 37 | 4 | 0 | 17 | 3.05 s | 4.05 s | 0 |
| 5 computers, 35 phones | best | 117 | 6 (5%) | 6 | 0 | 0 | 10 | 2.67 s | 3.95 s | 0 |

No request ran over 12 s, and the longest took 4.05 s (a 3-group request). Round 5's table counted 2.5 s a group past the first on an idle
container, up to 7.8 s. The counts of groups are unchanged, since an honest report's moves are.

## Tests and mutations

Typecheck (every package). Unit tests: chess, core and server, 4,576 passed and 2 skipped (they need Docker). The review's probes are tests. P1 to P6 and the lobby's T1 are in `judges-audit.test.ts`, "the delta review 4
of #1194". P1 and P2 run with padding alone and with padding and a real lie. P3 and P4 are one test, and P5 compares the bystander's
fair-play move with an honest pair's. T1 and T2 against the real `serverJudgeAt` are in the new `engine-queue.test.ts`, with three requests
at once (the third runs out). `judge.test.ts` checks that a padded report's board drops the padding and equals the honest board, that a
spot check's request names the boards' moves, and that `verdictBoard` fills only a pick, never above the server's best.
`engine-server.test.ts` checks the shared nodes and that every group is sent.

9 mutations, each run on the touched test files, were all caught: the board keeping padding, `verdictBoard` filling every template move,
`verdictMoves` without the boards' moves, groups at full nodes, groups one after another, the owed guard off (an owed audit asked
mid-round), owed audits asked at lock as before, a no-strike verdict's bots from the closer judge, and the fake without its clock. The owed
guard survived its first run, because no test had an owed audit answered mid-round, so the lobby's T1 now answers them there.
