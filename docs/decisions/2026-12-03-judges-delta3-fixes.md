# The judges after #1194's delta review 3 (Dec 3, 2026)

The review: `review/online-audit-fixes-delta3` (`review.md`, its probes in `probes/`). The director's calls: `notes/briefs/online-fixes-round5.md`
on `claude/director-notes`. Full lane.

## The cause: every fake engine server answered any number of moves

The engine container answers 400 to more than 8 moves (`engine/server.mjs`), and a verdict, an audit or a lone check often names more in a
crowd. Four rounds missed it because every fake engine server in the tests and sims answered any number of moves. Now:

- **One number.** `ENGINE_SERVER.movesMax` (8) in settings.ts. Fair play's `ENGINE_MOVES_MAX` and Squads' `verdictMovesOf` read it, and
  `engine-server.test.ts` checks `server.mjs`'s own copy against it. The container is unchanged, so no new image.
- **One fake.** `packages/server/test/engine-fake.ts` answers a request the way `Lobby.serve` does: the same split (`judgeGroups`,
  `mergeGroups`), then a container that rejects more than `movesMax` moves, as `containerScore` reads its 400. Every judges test
  (`judges`, `judges-audit`, `judges-ring.ts`), the boss checks' tests (`boss-check`, `review-fable-b3`, both `delta*-review-fable-b3`,
  `boss-powers-lobby`) and the judges' sims (`judge-audits.ts`, `many-judges.ts`, the new `judge-marks.ts`) answer through it. The two
  container-level stand-ins (`engine-server.test.ts`, `lobby-do-judges.test.ts`) hold the same rule. Without the split, 18 tests fail.

## M1: the request

- **The job decides its size, never a report.** `verdictMoves` now names the job's picks, its boss power's escapes and offers, each board's
  best and bots' picks, and each report's top 8 as the bots see them (`judgeCandidates`). It no longer adds any other move a report lists.
  An honest report lists no other move, so its request is unchanged (a test). A padded report adds nothing (probe E2's padded audit asked
  9 moves of the position's 20). A report's numbers for unlisted moves never scored anyone anyway, since `bestOf` reads only picks.
- **Groups of 8 that share an anchor.** `Lobby.serve` now calls `serverJudgeAt`. Up to 8 moves, it makes one search, as before. Past 8,
  it searches groups the container takes. The anchor is the board's best, sent first by the lobby (`anchored`). Every group carries it,
  with near-equal shares of the rest (16 others go 6, 5 and 5). The groups run one after another, all within the container's 12 s.
  Each later group's numbers are moved onto the first group's scale by the anchor's difference (`mergeGroups`), so separate searches
  compare like for like, as the re-check's anchor does. Up to `ENGINE_SERVER.fullGroups` (3 groups, 22 moves) search at the request's
  full node count. Past that, the groups share three searches' nodes, so no request takes longer than three searches. This covers
  verdicts, lone checks and a late answer's spot check too; those are older than this PR.
- **Counted once.** A request costs one search of the day's budget however many groups it takes, as `serverAllMovesAt` counts a position.
  The extra container time, from the table below, is 0.03 to 0.36 more searches a request. That keeps the day's 3,000 well under $1.

**The wait it adds** (the sim's second table below; 2.5 s a 2M-node search on the container, as `engine-container.yml` measures it). In
timed rounds, with people picking at random (the most distinct moves) or all picking the best move (the fewest), 3% to 33% of the judges'
requests are over 8 moves. Nearly all of those need 2 groups, 2.5 s more. At most 3% need 3 groups, 5 s more. None needs 4, and the most
moves asked is 17. On average that adds 0.1 to 0.9 s a request. The longest request is three searches, about 7.5 s, inside the lobby's
14 s wait (`SERVER_WAIT_MS`) and the container's 12 s. The round waits for its audit, so a round whose audit is over 8 moves reveals about
2.5 s later. Before, that audit was refused and the lobby rested.

## M1: a refusal isn't a blip

- `containerScore` now calls `rejected` for the container's 400, and for a position Stockfish refuses, which is never sent. That second
  case is my call: such a request will never be answered either, and before it rested the lobby too. `serverScored(…, rejected)` doesn't
  rest the server. A rejected audit fails closed for its pair at once ("the engine server can't search their job") and is never owed. An
  owed audit that's rejected fails closed, and the next one is asked at once. A lone check falls back as it did for any null. A verdict
  goes to M2's path. Each one counts on `judges.rejected` on the ops page. None should come now that requests are split.
- **An owed audit gets 2 tries** (`JUDGES.owedTries`). An ask with no answer counts as a try, and so does one lost (a minute with no word).
  After the second it fails closed for its pair alone, and the owed audits behind it are made. Before, `payOwed` asked the same refused
  audit after every rest, all match long.

## M2: a failed verdict and the third device

- **The third device settles it first.** When a dispute's verdict fails (no answer, refused, rejected or empty) while its third device is
  still out, the job is handed to that device for its window (`refereeWaitMs`, from when it was asked), as a dispute during a rest is
  (`noVerdict`). Two of three settle it, and the one that differs is struck. Only if it doesn't settle does the fallback come. I do this in
  every lobby, not only where audits are due. A dispute during a rest already works this way everywhere, it's one branch fewer, and in a
  friends' lobby it keeps the match vouched when two of three agree.
- **The fallback's tie-break is the judges' random draw** (`jrng`) between judges with the same strikes. It's never the speed a device
  reports. In the test over 8 seeds, the liar's answer is kept 3 times whatever speed it reports. Before, it was kept every time it
  reported the higher speed.
- **Left:** owing the verdict for blame. It needs a second kind of owed entry with its own count of unchecked jobs, which isn't small.
  The fallback still fails closed for the job's three devices, and rule (b) bounds it at two a match.

## Nits

- **N1:** engine.md now says a blip unvouches a small match. In the sim, both 6-phone and both 10-phone matches were unvouched, with the
  host scoring 26 and 13 rounds; nobody was marked. From 30 devices up, nothing happened.
- **N2:** under rule (b), a device that goes silent while the checks are off is benched only at its second unchecked job, so it can mark
  two honest partners a match. Each of its jobs used alone marks the answerer and the silent device. Round 3's estimate of one assumed it
  was benched at the first.
- **N3:** engine.md says that after a rest, the owed audit goes as the next round locks, ahead of that round's own audits and at the full
  node count, because `boards` is counted before the round's jobs exist. The first audited round after a rest waits about one more search
  (2.5 s).

## The note's tables, re-run with the shared fake

`npx tsx packages/sim/scripts/judge-marks.ts 2` (one run, 2 seeds, 80 jobs a match). The cells give players marked, matches unvouched (of
2) and rounds the host scored. "honest" is a healthy server held to its 8 moves: with the review's capped fake and no split, it was round
4's "day spent" row. "blip": the first audit after the 10th job gets no answer. "spent": every check refused for the day's budget.
"down": nothing answered all match.

| Devices | honest | blip | spent | down |
| --- | --- | --- | --- | --- |
| 6 phones | 0.0 of 6; 0; 0.0 | 0.0 of 6; 2; 26.0 | 6.0 of 6; 2; 67.5 | 6.0 of 6; 2; 67.5 |
| 10 phones | 0.0 of 10; 0; 0.0 | 0.0 of 10; 2; 13.0 | 9.5 of 10; 2; 57.5 | 9.5 of 10; 2; 57.5 |
| 30 phones | 0.0 of 30; 0; 0.0 | 0.0 of 30; 0; 0.0 | 23.5 of 30; 0; 0.0 | 23.5 of 30; 0; 0.0 |
| 60 phones | 0.0 of 60; 0; 0.0 | 0.0 of 60; 0; 0.0 | 23.0 of 60; 0; 0.0 | 23.0 of 60; 0; 0.0 |
| 5 computers, 35 phones | 0.0 of 40; 0; 0.0 | 0.0 of 40; 0; 0.0 | 25.5 of 40; 0; 0.0 | 25.5 of 40; 0; 0.0 |

The review's capped fake, with no split, had the honest server mark 6 of 6, 9.5 of 10, 23.5 of 30, 22.5 of 60 and 25 of 40, with both small
matches unvouched. With this round's changes, it marks nobody. The short rounds' honest runs made 417 requests, and 22 of them, all audits, needed
groups.

The judges' requests in timed rounds (an honest server; 2 seeds, 80 jobs a match). "Wait added" counts 2.5 s for each group past the first.

| Devices | People pick | Requests | Over 8 moves | 2 groups | 3 groups | 4+ groups | Most moves | Average wait added a request |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 6 phones | random | 156 | 41 (26%) | 41 | 0 | 0 | 13 | 0.66 s |
| 6 phones | best | 155 | 24 (15%) | 24 | 0 | 0 | 10 | 0.39 s |
| 10 phones | random | 131 | 36 (27%) | 36 | 0 | 0 | 11 | 0.69 s |
| 10 phones | best | 108 | 20 (19%) | 20 | 0 | 0 | 10 | 0.46 s |
| 30 phones | random | 84 | 19 (23%) | 18 | 1 | 0 | 16 | 0.60 s |
| 30 phones | best | 91 | 3 (3%) | 3 | 0 | 0 | 9 | 0.08 s |
| 60 phones | random | 86 | 20 (23%) | 18 | 2 | 0 | 16 | 0.64 s |
| 60 phones | best | 75 | 6 (8%) | 6 | 0 | 0 | 10 | 0.20 s |
| 5 computers, 35 phones | random | 123 | 41 (33%) | 37 | 4 | 0 | 17 | 0.91 s |
| 5 computers, 35 phones | best | 117 | 6 (5%) | 6 | 0 | 0 | 10 | 0.13 s |

**Round 4's note, corrected** (`2026-12-03-judges-delta2-fixes.md`; its fakes answered any number of moves). Re-run with the shared fake
and this round's split, a spent day still marks 6 of 6, 9.5 of 10, 23.5 of 30, 23 of 60 and 25.5 of 40 players, as it said. An outage for
a whole match marks the same: every audit is owed and fails closed at the end. A blip still marks nobody, but both 10-phone matches were
unvouched too, not only the 6-phone ones (round 4's table said nobody at 10 phones). The host scored 13 rounds there and 26 at 6 phones.
Round 4's numbers held for audits of 8 moves or fewer. Without the split, one audit over 8 moves cost a healthy server's match what a spent
day does.

## Tests and mutations

Typecheck (every package). The review's probes are tests: E1 (6 phones, timed rounds, with and without an outlier: 91 audits in 14 minutes,
none missed, no rest, nobody marked), E2 (one padded answer: its audit asks 9 moves, and 120 audits are made in the next 20 minutes) and
E3 (a padded lie from a device reporting the top speed: the verdict decides, and the third device's answer strikes the liar). New tests
cover a rejected audit and owed audit, the try limit (asked twice, then failed closed for its pair alone), a lost owed audit counted as a
try, a failed verdict settled by the third device (no answer, and rejected), the fallback's draw, `serverJudgeAt`'s groups, nodes,
count, merge and `rejected`, the split through the lobby's Durable Object, and `verdictMoves` for honest and padded reports.

10 mutations, each run on the five touched test files, were all caught: the referee handoff off, the tie-break by reported speed, no try
limit, a rejection resting the server, a rejected audit owed, a rejected owed audit waiting, `verdictMoves` untrimmed, no split, no
anchor shift, and a lost owed audit not counted as a try. The last survived the first run, so its test was added. The Durable Object's
split test failed under unrelated mutations at first: the lobby seeds itself, so its first audit was sometimes a turn only bots picked in
(8 moves). It now plays until an audit needs groups.
