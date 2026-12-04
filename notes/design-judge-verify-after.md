# Design: the judges' audits verify after once the day's checks are spent (Dec 4, 2026)

Brief: `notes/briefs/judge-audits-verify-after.md`. Branch `claude/judge-verify-after`. Decision note:
`docs/decisions/2026-12-04-judge-verify-after.md`. Measurement: `reports/judge-replay-parity.md`
(`packages/sim/scripts/judge-replay-parity.ts`).

## 0. The short version

1. **Live audits are unchanged while the day's checks last** (`ENGINE_SERVER.auditShare` of `ENGINE_DAILY_SEARCHES`: 1,000 a day).
2. **Once they're spent**, an audit drawn (or refused, or owed from a rest) and a lone answer used alone no longer fail closed. The job
   settles on the devices' numbers, as an unaudited job's do, and the check goes on a D1 queue (`judge_replays`). Nobody is marked
   unaudited, benched or unvouched because the budget ran out.
3. **The residents' host replays it** with the engine server's own program (`engine/server.mjs`) and the same native Stockfish 17.1 file
   (`engine/Dockerfile`'s release, checked by SHA-256), at the node count and in the groups the live check would have used. The Worker
   works out the verdict with the lobby's own code (`mergeGroups`, `verdictBoard`, `distanceFrom`). **`soloBlame` (50) or more off on any
   move: a strike on each account** by `recordJudgeStrikes` (a watch case, a person looks), and nothing else.
4. **Parity, measured:** the host's copy of the engine server gives the engine server's numbers exactly: 300 of 300 recorded jobs
   identical, run in separate processes in a different order with unrelated searches between. So a replay means exactly what a live audit
   would have.
5. **A finding for the director (not changed here):** against the real engine server (native 17.1), an honest device's numbers reached
   **50.3 points** on 1 of 300 jobs (section 4). The 50-point line was calibrated against a WebAssembly stand-in (47.5 max then), never
   native 17.1. Live audits strike honest pairs at that rate today, and replays inherit it. Section 4 has the numbers and options.
6. **Queue:** about 8,800 replays a day at 1,000 daily players, 4,700 to 13,000 at 10,000. About 3.3 KB a row, deleted at its verdict,
   or unreplayed after **24 hours** (`JUDGE_REPLAY.keepHours`), striking no one.
7. **Cost:** the replays' CPU, billed on use, is about **$18 a month at 1,000 daily players and $10 to $27 at 10,000**: about what the same
   audits would cost live (CPU is the same price on both containers). What verify after saves is the wait and the engine container's peak
   (section 6). **The host does grow:** not for the replays alone, but the 1 v 1 deep check already fills it near 500 daily players
   (ops.md), and the boss checks plan to use it too.

## 1. What changes in the lobby (`lobby.ts`)

| Where | Before | After (with the queue: `LobbyIO.replay`) |
| --- | --- | --- |
| An audit drawn while `checksSpent` (`accept`) | `unaudit` the pair | `verifyAfter("audit")`, the job settles |
| An audit refused for the budget (`audited`) | `unaudit` the pair | `verifyAfter("audit")` |
| An owed audit refused (`owedScored`) | `unaudit` the pair | `verifyAfter("audit")`, `uncheck(-1)` |
| Owed audits waiting when the checks run out (`spend`, new) | stayed owed, failed closed at the match's end | go on the queue at once, `uncheck(-1)` (one being asked: with its answer, or at the match's end) |
| An answer used alone while `checksSpent` (`useAlone`) | `unaudit` every device given the job | `verifyAfter("lone")`: the answering device's account alone, as `loneScored` strikes it |
| A rest (no answer), a container 400, a dispute with no verdict | fail closed / owed | unchanged |

Without the hook (tests, local runs, a lobby with no D1) everything fails closed as before, with the same reasons. A judge with no account
can't be struck, so its check isn't queued (nothing else changes for it). Each queued check carries: its id (`<code>:<created>:<job>`), the
match as its strikes name it (`<code>:<created>`), the accounts to strike, the position, the request's moves (anchor first), the node count
(`serveNodes`), the job and the board that scored it.

**Lone answers:** the same fallback, as the brief asked. The live lone check strikes only the answering device; so does the replay. The
silent partner is no longer marked: the lie may have been for its pick, but nothing proves it, and marking it made honest slow phones pay
as solo games on spent days.

## 2. The queue (`judge-replays.ts`, table `judge_replays`)

- **Where:** D1, one row a check (`id` primary key, `created_at` indexed, `taken_at`). About 3.3 KB a row (300 recorded jobs: median
  3,319 bytes, max 3,472).
- **How long:** deleted at its verdict. A check not replayed within `JUDGE_REPLAY.keepHours` (24) is deleted unreplayed by the Worker's
  15-minute schedule (`purgeReplays`), counted as `judges.replayExpired`, and **strikes no one**; a late answer for it is refused (409).
  A day covers the evening backlog (section 5) with room to spare, and caps the table at one day's checks (about 30 to 45 MB at
  10,000 daily players if the host were off all day).
- **Host routes** (`/api/admin/residents/replay`, the residents' Access token): `GET` lists the oldest checks waiting (at most
  `listMax` 10), each as the container's searches (`judgeGroups`, `groupNodes`), and marks them taken, so they aren't listed again for
  `retryMinutes` (10). `POST {id, answers}` takes one list of scores a search; the Worker merges and judges them, strikes if it's 50 or
  more off, and deletes the row. Answers that aren't the listed searches' moves are refused (400) and the check waits.
- **Privacy:** a position, the judges' numbers and account ids, for at most a day: inside the privacy page's "each online match's moves
  and how they compare with strong play" kept for fair play. No change to the page.

## 3. The host (`scripts/residents/replay.ts`)

- One loop beside the 1 v 1 judge and the pricing loop. On its first job it fetches the release file `engine/Dockerfile` names (80 MB),
  checks its SHA-256, unpacks the binary to `~/.cache/hunchess/`, and runs `nice -n 10 node engine/server.mjs` on a local port. Nothing
  is fetched while the queue is empty; the image stays Node and git, so **no image push and nothing for Eric**. A test holds the release
  URL equal to the Dockerfile's.
- It only searches and posts; it never judges. An engine that fails posts nothing (the check is listed again after 10 minutes); an engine
  that won't start isn't tried again for 15 minutes (no 80 MB fetch a minute).
- The heartbeat gains `replayed` (jobs, searches, ms a job); `GET /api/admin/residents` gains `replays` (waiting, the oldest's age).
- **Host down or behind:** the queue waits. Lobbies don't know or care: their jobs have already settled. Past 24 hours a check is
  dropped unreplayed. No strike ever comes from a check that wasn't replayed.

## 4. Parity with the engine server, measured

`packages/sim/scripts/judge-replay-parity.ts`, `reports/judge-replay-parity.md`. 300 jobs from `judge-determinism.ts`'s builder (a library
opening, 0 to 30 plies, 3 to 10 people's picks with blunders, 6 bots), each answered by an honest device (the app's Stockfish 19 lite at
250k nodes, the job's quick part) and turned into the lobby's audit request (`verdictMoves` anchored on the best, 2M nodes, split into
groups of 8: 73% of them needed 2 groups).

| Comparison | Jobs | Result |
| --- | --- | --- |
| The host's copy (engine/server.mjs + native 17.1) against the engine server's (the same, another process, shuffled, a search before each) | 300 | **300 identical** |
| An honest device against native 17.1: worst move's difference (points) | 300 | median 6.0, 90th 23.4, 99th 44.3, max **50.3** (1 job at 50 or more) |
| An honest device against the host's own WebAssembly full-network 19 at 2M | 150 | median 6.5, 90th 28.7, max 50.3 (1 job); the two references differ by up to 36.3 points on a job |

**So:** the host runs native 17.1, not its WebAssembly build: only the same file gives the engine server's numbers, and WebAssembly is
also about 3 times slower (9.2 s a job against 3.2 s, median; 4.4 s at the 90th).

**The finding (for the director):** the job at 50.3 is an honest phone (Stockfish 19 lite, 250k nodes) seeing a move lose 50 points where
the server's 2M-node search sees it lose all 100. The live audit would strike that honest pair today. `reports/judge-determinism.md`'s 47.5
"worst honest" was measured against WebAssembly 19 full network as a stand-in for the server and never against native 17.1. At about 1 in
300 audits, and the replays carrying most audits on a spent day (section 5), that's about 30 failed audits a day on honest pairs (60 watch
cases) at 1,000 daily players, live audits included. Options, each the director's or Eric's (`soloBlame` is a fair-play line): measure more jobs (this script, about 10
minutes per 150 on 3 cores) and raise `soloBlame` past the honest tail against native 17.1 (60 would clear everything measured here); or
keep 50 and let the person reading each watch case weigh it, since a strike is never more than a watch.

## 5. Volume and the host's headroom

**Estimates** (the repo has no launch number): a daily player plays about 2 public 50 v 50s a day; at 1,000 daily players a match has about
10 people judging, at 10,000 about 30 to 60. Audits per 80-round match by people judging (measured, `2026-12-03-judges-review-fixes.md`):
49 at 10, 21 at 30, 17 at 60. The first 1,000 checks a day stay live.

| Daily players | Matches a day | Audits a day | Replays a day | Replay CPU a day (3.5 s each) | Average vCPU |
| --- | --- | --- | --- | --- | --- |
| 1,000 | ~200 (10 judging) | ~9,800 | **~8,800** | ~31,000 s | ~0.36 |
| 10,000 | ~330 to 670 (60 to 30 judging) | ~5,700 to 14,000 | **~4,700 to 13,000** | ~16,000 to 46,000 s | ~0.19 to 0.53 |

Lone answers on a spent day are a few a match at most (used alone only after the partner's whole 15 s window), inside the audits' error.

**The host today** (DEPLOY.md, measured with 40 residents online): 0.25 vCPU on average, 0.43 at peaks, of its 1 vCPU. Its spare (about
0.75 vCPU, 64,800 vCPU-seconds a day) covers the replays at either size on average. At the evening peak (about 3 times the average) the
queue backs up and drains after: at 1,000 daily players, about an hour behind at the peak's end; at 10,000 (the high end), about 3 hours,
drained overnight. Both well inside the 24-hour keep.

**But the host is promised to others too:** the 1 v 1 deep check needs about one vCPU by 500 daily players (ops.md, "the host needs
standard-3 by then"), and the boss checks (`design-solo-pay-server-bosses.md` 15.7) plan 4,900 vCPU-seconds a day at 1,000 daily players and
49,000 at 10,000 (1,550 and 15,500 after its PR 6). The replays add 0.2 to 0.5 vCPU. When the host fills, the choice is the boss design's:
standard-3 (2 vCPU, 8 GiB: about $13 a month more memory) or a checks-only second instance (about $41 a month), with Eric's OK and the
measured backlog. The queue makes the timing safe: a full host means late strikes, then dropped ones, never a match waiting.

## 6. Cost

CPU is billed on use at $0.00002 a vCPU-second on both containers, and the host's memory is already paid:

| Daily players | Replay CPU a month | The same audits live on the engine server |
| --- | --- | --- |
| 1,000 | **~$18** | ~$18 of CPU, and the rounds wait 2 to 3 s for each |
| 10,000 | **~$10 to $27** | the same CPU, but one engine container can't take it at the peak (below) |

**Why verify after is the cheaper idea** (Eric's question): not the CPU itself, which costs the same, but where it runs. Live audits sit in
the round (2 to 3 s each in a small lobby) and in the engine container's one queue, shared with verdicts and re-checks, with a 12 s limit
per request. At 10,000 daily players live audits alone would need about 1.6 vCPU at the evening peak, beyond the one `engine-1` instance
(more instances need routing code), and timeouts there rest a lobby's checks for 5 minutes. Replays run off the round, at low priority,
on a host that's on anyway, and catch up overnight. Raising `ENGINE_DAILY_SEARCHES` stays a lever: every live audit is still better than a
replay (its lie never scores the job).

## 7. What a cheater can still get

| Cheat | Live audit | Verify after (spent day) |
| --- | --- | --- |
| A ring's agreed lie on an audited job | Never scores; a strike on each | **Scores that round**; a strike on each minutes to hours later |
| The ring's second and later jobs together (`pairAudits`) | All audited live | All replayed; none benches the pair this match |
| A lie used alone (partner silent) | The server's numbers score; a strike | Scores that round; a strike on the answering account |
| Draining the day's checks on purpose | Today: honest players paid as solo (a griefing lever) | Gone: nothing to gain but lies that stand until struck |

The trade is the director's call: on a spent day a ring's lies stand for the match and every one 50 or more off reaches its accounts'
records. A later step, if replays show rings, could send a failed replay back to its lobby while the match is still on (benching the
pair, as a live failed audit does). Not built: it needs the Worker to reach a lobby by its code after the fact.

## 8. Open calls for the director

1. **`soloBlame` against native 17.1** (section 4): measured 50.3 for an honest phone on 1 of 300. Raise it (60?), or keep 50.
2. **Disputes with no verdict when the match pool is spent** (verdicts share the other two thirds of the day's searches): they still fail
   closed for both judges and the referee. The same fallback could take them (replay both boards, blame as a verdict does). Not built: a
   dispute means one answer is wrong, the brief didn't ask, and it's rarer.
3. **Owed audits still unmade at the match's end after a rest** (not the budget) still fail closed. The queue could take them too (the
   host is a separate container, so an engine server down doesn't stop it). Not built, as the brief is about the budget.
4. **The host's size** (section 5): decide with the 1 v 1 deep check and the boss checks, from the heartbeat's `replayed` and the report's
   `replays` once real traffic comes.
