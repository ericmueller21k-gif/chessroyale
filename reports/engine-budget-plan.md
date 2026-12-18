# The engine server's daily searches: a launch plan (Dec 18, 2026)

The engine lane's plan for `ENGINE_DAILY_SEARCHES` (3,000) before launch, with numbers. It changes no setting. Raising the cap and adding
an instance cost money, so those steps wait for Eric's OK. The pacing step is code, and the director decides it.

**The short version:** money isn't what limits us. A day's 3,000 searches cost about $5 a month of CPU, and the instance's memory, about
$41 a month, is paid whenever it's awake, whatever the cap. What limits us is the one `engine-1` instance, which answers about 1,200
searches an hour, one at a time. At 1,000 daily players today's settings already ask it for more than that in the first hour of the US
evening, because the judges' audits spend their whole day's slice in that hour. So the plan paces the live audits first, raises the cap
to 6,000 at launch for the close-call re-checks, and at about 2,000 to 3,000 daily players moves the instance to two vCPUs running two
engines. On the way it found a gap: when the day's searches run out, a lobby's close calls get no re-check at all, where the area page
said the host would re-check them (section 1, step 1b).

## 1. What the day's searches pay for today

Every search the Worker sends `engine-1` is counted once in D1 (`engine_usage`, a UTC day). `takeBudget` in
`packages/server/src/engine.ts` splits the day's cap into rows:

| Row | Who searches | Share of the cap | At 3,000 | When the row is spent |
| --- | --- | --- | ---: | --- |
| `<day>:audit` | The judges' audits (`JUDGES.auditShare` of agreed jobs in public matches, every job of a pair seen twice) and lone answers | `ENGINE_SERVER.auditShare`, a third | 1,000 | Verify after: the job scores on the devices' numbers and the residents' host replays the check within 24 hours, striking the same way. |
| `<day>:squads` | Squads' checks of one party's word (lone samples, spot checks) | `squadsShare`, a tenth | 300 | The party's answer stands, as with no engine server. |
| `<day>` | Close-call re-checks, verdicts on disputes, Squads' verdicts, and solo | The rest | 1,700 | In a lobby, close calls go unchecked (below); a dispute with no verdict fails closed for its judges (their result pays as a solo game). |
| `<day>:solo` | Solo's re-checks (`/api/engine/score`), inside `<day>` | `soloDailySearches`, never over `soloShare` | 1,000 | The device re-checks itself. |
| `<day>:recluse` | The Hidden Boss's moves | Outside the cap | — | Never refused (bounded by his fights, about 150 searches a long one). |

Fair play's deep re-check has its own instance (`fairplay-1`) and its own cap (`FAIRPLAY.deep.dailySearches`, 500), outside all of these.

Only one fallback costs players anything they can see, and it's worse than the area page said until today. When `<day>` runs out (or the
server doesn't answer in time), a lobby's close calls aren't re-checked at all. The host was told to leave its re-check to the server
(`serverRecheck` in the score request: `packages/app/src/net.ts` `hostScore` skips `recheckCloseCalls`), and when the server can't answer,
`lobby-do.ts` `recheckOnServer` keeps the host's quick numbers. The judges' path does the same: "the judges' numbers stand if the server
couldn't answer" (`lobby.ts`, the `recheck` answer). Only solo's device re-checks for itself. That breaks the engine lane's rule that every
server path degrades to the host's own engine. `reports/deep-accuracy.md` measured what each judge does to the cuts over 600 replayed
100-player matches:

| Who re-checks close calls | Cut while really in the top half | Cut while really in the top quarter |
| --- | ---: | ---: |
| The engine server (full network, 2M nodes) | 2.09% | 0.37% |
| A computer (lite, 2M nodes) | 3.52% | 0.63% |
| No re-check (lite, 250k) | 5.86% | 1.70% |

A spent `<day>` puts a lobby's rounds on the last row: a player really in the top quarter is cut unfairly about 4.6 times as often (1.70%
against 0.37%). Had the host re-checked on its own device at `recheckNodes` (700k), the fallback would sit between the last two rows. So
`<day>` is the row to protect, and the fallback is worth fixing on its own (step 1b below). A spent audit row costs less, since its checks
still happen within a day, with the same strikes.

## 2. What it costs (Cloudflare's prices, checked Dec 18)

Containers bill CPU on active use at $0.00002 a vCPU-second, and memory ($0.0000025 a GiB-second) and disk ($0.00000007 a GB-second) on
the instance's size for as long as it's awake. Workers Paid includes 375 vCPU-minutes, 25 GiB-hours and 200 GB-hours a month.
`engine-1` is a `standard-2` (1 vCPU, 6 GiB, 12 GB) that sleeps after 3 idle minutes (`sleepAfter`).

- **A search:** about 2.6 s of CPU for a plain request and 4 s for a split one (`ENGINE_SERVER.splitSearches`), about 3 s on average
  (ops.md: four plain or two split requests in any 12 s). That's about $0.00006 of CPU, so **each 1,000 searches a day costs about $1.80
  a month**. Today's 3,000 is $5.40 a month at most; 6,000 is $10.80.
- **An awake instance:** $0.057 an hour for its memory and disk, **about $41 a month awake all day**. Before launch it sleeps most of the
  day. From about 1,000 daily players a match with a person is running at almost every hour, so it stays awake, whatever the cap.
- **`fairplay-1`:** woken by the deep re-check's cron (every 15 minutes, `perRun` 40). At its full 500 a day it's awake about 8 hours a
  day, about $15 a month.
- **The Hidden Boss:** about 1.5 cents a long fight, on `engine-1`'s CPU.

ops.md suggests a $20 a month billing alert. Once players keep `engine-1` awake, it alone costs about $41 a month, and the residents' host
(also a `standard-2`, always on) another $41, so that alert would fire in launch week. About $150 a month is the right first alert (section
5's table).

## 3. How many searches a match asks for

One run of `packages/sim/scripts/many-judges.ts` (honest scenario, as shipped, `JUDGE_OUT=budget-plan MODES=judges run honest 3`): a
public 50 v 50 through the real `LobbyCore`, six devices judging (two computers, four phones), devices and the stand-in server scored by
real Stockfish. The audits at 10, 30 and 60 people judging are the Dec 3 measurement (`2026-12-03-judges-review-fixes.md`).

SIM_TABLE

Honest devices never disagreed, so there were no verdicts and no lone checks. The re-checks come to about 0.11 a round, the same rate as
`reports/many-judges.md` measured before the audits (15.5 in 127 rounds). **An 80-round match asks for about 9 re-checks.** The audits
depend on how many people judge, because every job after a pair's first together is audited (`pairAudits` 2): **about 66 of 80 jobs with
6 people judging, 49 with 10, 21 with 30 and 17 with 60.**

## 4. Demand and the one instance

These use the director's estimates from the verify-after design (`notes/design-judge-verify-after.md` on `claude/director-notes`,
section 5): a daily player plays about two public matches a day, with about 10 people judging at 1,000 daily players and 30 to 60 at
10,000; 6 people at 100. Solo is a guess (no measurement of a keen solo player yet), held at its 1,000. The evening's busiest hour carries
3 times the average, which is 12.5% of the day.

| Daily players | Matches a day | Re-checks | Audits wanted | Solo | Squads | `<day>` wanted (re-checks + solo) vs 1,700 | Busiest hour, while audits last |
| ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 100 | ~33 | ~300 | ~2,200 | ~200 | small | ~500: fits | ~340 an hour: 28% of `engine-1` |
| 1,000 | ~200 | ~1,800 | ~9,800 | ~1,000 | ≤300 | ~2,800: **about 1,100 re-checks a day fall back to devices** | **~1,575 an hour: 131%** for about 50 minutes |
| 10,000 | ~330 to 670 | ~3,000 to 6,000 | ~5,700 to 14,000 | 1,000 | ≤300 | ~4,000 to 7,000: **most re-checks fall back** | ~1,200 to 2,600 an hour: 100% to 220% |

**The instance.** `engine-1` searches one request at a time (`engine/server.mjs`, `serial`), and a request has 12 s
(`ENGINE_SERVER.requestMs`) from when it's sent, its wait in the queue included. At 3 s a search it answers about 1,200 an hour. Waits grow
fast near that: with requests arriving at random, one waits about 3.5 s in the queue at 70% busy and 8.5 s at 85%, and at about 86% the
wait and its own search pass the 12 s limit. A request that runs out rests the engine server for that lobby's judges for 5 minutes
(`serverRestMs`), so overload spreads. **About 840 searches an hour
(70%) is the most one instance should be asked for, which is about 6,700 a day with the evening's peak.**

**Why the first hour of the US evening.** The UTC day starts at 7 pm Eastern (winter). Every row is fresh then, and the audits come at
about 12.5% of 9,800, 1,225 an hour, so at 1,000 daily players the audits' 1,000 are gone in about 50 minutes, with `engine-1` over its
limit the whole time. Raising the cap without pacing makes that burst longer. The same timing helps the other rows: the US evening falls at
the start of the UTC day, so `<day>` runs out (at 1,000 daily players) after about 60% of the day's matches, in the US morning or afternoon.
Europe's evening (18:00 to 22:00 UTC) gets the spent end of the day.

## 5. The plan

| Step | When | What | Who decides | Cost a month |
| --- | --- | --- | --- | --- |
| 0. Measure | Now | The morning digest shows only "N of cap searches today", read at 14:00 UTC partway through the day. Show yesterday's total on each row and the hour each one ran out, plus the busiest hour's searches. | Director (ops' digest, engine's health numbers) | None |
| 1. Pace the live checks | Before launch | A live audit or lone check goes only while the last 5 minutes' searches on every row are under 70 (70% of what one engine does in 5 minutes; a row a 5-minute slot beside the day's). Past it, it's queued for replay exactly as on a spent day. Re-checks, verdicts and solo are never paced, so they keep the instance at the peak. An hour's line would let the first half hour burst at full speed, hence 5 minutes. | Director (full lane: it changes when audits run) | None (the replays' CPU is the same either way) |
| 1b. Mend the re-check's fallback | Before launch | When a lobby's server re-check is refused for the day, or not answered, the lobby stops sending `serverRecheck` for the rest of the match, so the host re-checks its own close calls at 700k again. This is the host path's fix (`lobby-do.ts`, `lobby.ts` `serverRechecks`). The judges' path has no device re-check while `JUDGES.deepOnDevices` is off, so its fix is the director's call. | Director (targeted lane, engine) | None |
| 2. Raise the cap | At launch, after step 1 | `ENGINE_DAILY_SEARCHES` 3,000 → 6,000. `<day>` grows from 1,700 to 3,400, which covers 1,000 daily players' re-checks and solo (about 2,800). The audits' slice grows to 2,000, paced by step 1. One engine takes it: 6,000 a day is 750 in the busiest hour, 62%. | **Eric** (money) | **+$5.40** of CPU ($10.80 in all) |
| 3. Two engines in the instance | At about 2,000 to 3,000 daily players, or when step 0 shows `<day>` spent before 18:00 UTC two days running, or the busiest hour over 840 | `EngineServer` from `standard-2` to `standard-3` (2 vCPU, 8 GiB), with `engine/server.mjs` running two single-thread Stockfish processes and handing each request to the free one (container code and a new image; no Worker routing). Step 1's line doubles to 140, and the cap goes to 12,000. At 10,000 daily players that's about 6,800 for re-checks and solo against about 7,000 wanted, and the busiest hour (about 1,500) is 62% of two engines. | **Eric** (money), director (code) | **+$13.70** of memory and disk on `engine-1` (and `fairplay-1`'s awake hours cost a third more, about +$5), plus $10.80 of CPU for the extra 6,000 |
| 4. Four engines | Past about 10,000 daily players, by step 0's numbers | `standard-4` (4 vCPU, 12 GiB) with four engines, the same code as step 3. | **Eric** (money) | About +$40 over `standard-2` for `engine-1` |

Things this plan rules out, and why:

- **Fewer nodes a re-check or fewer re-checks** (`SERVER_RECHECK_NODES`, `recheckMax`) would stretch the same instance further, at the
  cost of the cuts' accuracy that section 1 measured. Eric's first priority is fair scoring, so the server isn't skimped where it's needed.
- **More live audits instead of replays** would need about 1 vCPU at the evening peak at 1,000 daily players and 1.6 at 10,000 (the
  verify-after design's numbers). Live audits stop a lie from scoring that round, which replays don't, so step 2's extra 1,000 live audits
  are worth having, but only paced.
- **Stockfish on two threads** would make each search faster, but a search on several threads gives different numbers from run to run.
  The replays and the 60-point line rely on the server's numbers being exactly repeatable (`reports/judge-replay-parity.md`: each search
  starts from `ucinewgame` on one thread). Two single-thread engines keep that, which is why step 3 runs two processes.
- **A second instance** (`max_instances` 2 → 3) costs about $41 a month awake and needs the Worker to route lobbies between instances.
  Step 3's bigger instance doubles the engines for about $14 with no routing.

**What it all costs, the engine's containers:**

| Daily players | `engine-1` awake | Its CPU | `fairplay-1` | Total a month |
| ---: | --- | ---: | ---: | ---: |
| 100 | part of the day (`standard-2`), about $10 to $20 | ~$3 | ~$5 | **~$18 to $28** |
| 1,000 (step 2) | all day (`standard-2`), $41 | $10.80 | ~$15 | **~$67** |
| 10,000 (step 3) | all day (`standard-3`), $55 | $21.60 | ~$20 | **~$97** |

The residents' host (ops' lane: the replays, the 1 v 1 checks, the residents) is on top: $41 a month always on, plus about $18 a month of
replay CPU at 1,000 daily players.

## 6. What this couldn't measure

- **Real traffic:** pre-launch the site has one player, and this lane doesn't read Cloudflare's live numbers. Every daily-player figure is
  an estimate; step 0 replaces them in launch week.
- **Solo's demand:** no keen solo player has been measured against `perAccountDaily` (200). It's held at its 1,000 here.
- **Raids, Classic and Squads** ask the server the same way a 50 v 50 does and are folded into the director's "two public matches a day".
  Squads' own checks stay inside their 300.
- **Search time:** 3 s is ops' average. If most audits are split requests (4 s), one instance answers about 900 an hour and the 70% line
  is 630; step 1's line would then be 630.
- **The honest audits' differences** in this run (the stand-in server, the full-network WebAssembly build at 1M nodes, not native 17.1)
  reached HONEST_MAX points, under `JUDGES.soloBlame` (60). That isn't the calibration the solo line needs (native 17.1, 2,000+ jobs:
  `docs/decisions/2026-12-05-solo-blame-60.md`), but nothing here argues against 60.
