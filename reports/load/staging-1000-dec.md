# Load test, December: 1,000 players on staging

Dec 17, 2026, 07:59 UTC. One run against the staging Worker (`chessroyale-staging` on workers.dev, its own Durable Objects and its own
D1 database "hunchess-staging"), torn down right after. Same shape as October's (`staging-1000.md`, Oct 8): 1,000 simulated players
arriving evenly over 60 s, each staying 300 s, Crowd 50 v 50. The generator's own output is `staging-1000-dec-raw.md` (and `.json`).

## What happened, in short

**Two players in three never got in.** 677 of 1,000 failed on arrival with HTTP 500 "Something went wrong. Try again." The cause, from
the Worker's logs: `D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window.` (574 log lines, all this one
error). Cloudflare's docs: D1 throttled the database "after it consumed excessive CPU and memory resources over a ten-second period";
each D1 database is single-threaded. During the ramp minute the database took **30,680 read queries and 2,466 writes (about 550 a
second)**, roughly **60 statements for every arriving player**. In October the same arrival cost about 11.

The 323 who got in played normally and faster than in October: moves came back in 42 ms (p50), joining a lobby took under a second, and
nothing in the lobbies themselves strained.

**The first thing that breaks is D1 on the arrival path, and it breaks at 1,000, before 5,000.**

## Side by side with October

October's 1,000 run used one generator process at 125% of a core, so its round trips were partly the generator's own lag (its
5,000 run, with four processes, measured moves at 63 ms). December used two processes, peaking at 21% each.

| | Oct 8 (1,000) | Dec 17 (1,000) | |
| --- | ---: | ---: | --- |
| Players who got into a lobby | 1,000 | **323** | 677 failed with D1 overloaded |
| HTTP errors | 0 | **1,384** (all 500) | me 561, quests 332, live + heartbeat 330, play 116, events 45 |
| `GET /api/me` p50 / p90 | 15.7 s / 19.9 s | 433 ms / 632 ms | fast, but 56% failed |
| `GET /api/live` p50 / p99 | 1,321 ms / 7,893 ms | 131 ms / 525 ms | faster |
| Heartbeat (`/api/live`, in a match) p50 / p99 | 37 ms / 2,727 ms | 100 ms / 192 ms | slower median, far steadier tail |
| `POST /api/play` p50 / p99 | 71 ms / 630 ms | 286 ms / 677 ms | slower median (PLAY now reads fair play's device record: 7 statements) |
| PLAY to lobby p50 / p90 | 12.0 s / 17.0 s | 917 ms / 1,253 ms | much faster (October waited on `/api/me`) |
| WebSocket open p50 | 3,512 ms | 464 ms | faster |
| Queue wait p50 / p99 | 4.2 s / 13.2 s | 10.2 s / 59.0 s | slower: a third as many players, so lobbies filled slower (59 s is bots filling at the minute) |
| Move round trip p50 / p90 / p99 | 228 / 734 / 1,425 ms | 42 / 60 / 104 ms | faster (part of October's was the generator) |
| Quick chat round trip p50 | 187 ms | not measurable | guests can't send any chat since Dec 3 (`typed-chat.ts socketRefusal`); 246 lines refused as expected |
| Removed for being away | 0 | 23 | see "Open questions" |
| New since October in the generator | | `/api/status`, `/api/events` (each a minute), `/api/quests` (home), heartbeat `?busy=1` | |

## Where the 60 statements come from

Measured exactly on a local `wrangler dev` (one guest, one call at a time, `/api/ops/stats` reset between calls):

| Call | D1 statements | Notes |
| --- | ---: | --- |
| `GET /api/me`, a new guest | **37** (34 reads, 3 writes) | `wallets` read 5 times, `results` 5 times, `ranked_conduct` 3 times, and `users`, `welcome_crates`, `ranked_modes`, `chat_mod_log`, `ranked_1v1` twice each, in the one call |
| `GET /api/me`, the same guest again | 38 reads | every app load |
| `GET /api/quests`, the day's first | 11 (6 reads, 5 writes) | deals the day's quests; 3 reads after |
| `POST /api/play` | 7 (6 reads, 1 write) | fair play's device record, conduct, ranked modes |
| `GET /api/live` | 4 | 1 with this instance's caches warm |
| `GET /api/events` | 3 | then 2, every minute, for every open app |
| `GET /api/status` | 0 | |

October's arrival was `/api/me` at about 11 statements and nothing else. Today's is about 37 + 11 + 7 + 4 + 3 ≈ 62.

**A feedback loop is still there.** `packages/server/src/accounts.ts:566` (`schemaRun`) reads the schema's version with
`.catch(() => null)`, so when D1 is overloaded a new Worker instance takes the failed read as "no schema yet" and runs the whole schema
batch (every `CREATE ... IF NOT EXISTS`), then the per-table fallback, at the worst moment. The logs show it happened at least twice in
this run ("schema: columns read a table at a time (... overloaded)", "ledger trigger not made: ... overloaded"). October's report
proposed fixing exactly this (`docs/history/ops.md`, "proposed fixes (1)"); the Nov 10 schema speed-up made the normal path fast but
kept the catch.

## Steady play, after the ramp

From D1's analytics, minutes 08:01 to 08:03, with about 323 players in matches: about **2,350 read queries a minute**, so about 7.3
per player per minute (the heartbeat twice a minute, `/api/events` once, session reads when a request lands on an instance that hasn't
cached the session). At 5,000 players that is about 36,000 a minute, **about 600 a second, held**, before any arrivals.

## The first thing that would break at 5,000

1. **D1 on arrival (already broken at 1,000).** 5,000 arriving over 120 s is about 42 a second × 62 statements ≈ 2,600 statements a
   second, about five times what tripped the throttle tonight.
2. **D1 in steady play.** About 600 reads a second from polling alone, near a single D1 database's ceiling (Cloudflare: "if your
   average query takes 1 ms, you can run at most 1,000 queries per second", less with per-request overhead). Even with the arrival
   path fixed, this needs cutting before 5,000.
3. Not reached tonight: the matchmaker, the live hub and the lobbies held without a sign of strain (moves at 42 ms p50, PLAY p99 under
   0.7 s). October's 5,000 run saw the same for the players who got in.

## What it cost

From Cloudflare's GraphQL analytics for the deleted staging Worker (it shows as `__unknown__` once deleted) and its D1 database, at
Workers Paid list prices past the included monthly usage:

| Usage | Amount | Price | Cost |
| --- | ---: | --- | ---: |
| Worker requests | about 11,200 | $0.30 per million | $0.003 |
| Durable Object requests (with WebSocket messages at 20 to 1) | about 3,800 | $0.15 per million | $0.001 |
| Durable Object duration | about 72 s active × 128 MB ≈ 9 GB-s | $12.50 per million GB-s | $0.0001 |
| D1 rows read | 77,515 | $0.001 per million | $0.0001 |
| D1 rows written | 17,541 | $1.00 per million | $0.018 |
| **Total** | | | **about 2 cents**, and $0 while the month stays inside the plan's included usage |

A 5,000 run of the same shape would be about five times that: around 10 cents.

## Proposed items (no fixes in this branch; Eric picks)

| # | Item | Size | Lane |
| --- | --- | --- | --- |
| 1 | **`schemaRun`: only migrate when `meta` is really missing.** Rethrow any other error (an overloaded D1), and share one in-flight check per instance. Stops new instances adding the whole schema batch during an overload. | small (a few lines and a unit test) | full (stored data) |
| 2 | **`/api/me`: read each table once.** The profile build reads `wallets` and `results` five times each and six more tables twice; read each once and pass it along, and send what's left as one `db.batch`. Target: 37 statements to about 15, one round trip. Signed-in players' every app load gets the same saving. | medium | full (accounts, stored data) |
| 3 | **D1 overloaded is "busy", never a 500.** Catch D1's overloaded error and answer 503 with `retryMs`; PLAY already shows "Servers are busy, you're in line" for its own overload, and `/api/me` gets a short retry in `account.ts`. Ops rule: "Degrade, don't die". | small to medium | full (sign-in path) |
| 4 | **`/api/events` once a minute for every open app.** Keep each session's "you" part per instance for a minute, or skip the per-player reads while no event is open to them. About a third of steady-state reads. | small | targeted |
| 5 | **Quests dealt on the first read** (11 statements). In production only signed-in players get quests, once a day each, so this matters less there than on staging; fold the deal into one batch. | small | full (rewards) |
| 6 | **D1 read replication** (Cloudflare's Sessions API) for the read-heavy profile and polling paths, or moving the hottest polled reads into the live hub's memory. The way past one database's ceiling for 5,000 and up. | large | full |
| 7 | **Away removals in the run** (23 of 323): find whether the generator misses its team's turns or the server lost picks (below). | small investigation | targeted |
| 8 | **`staging.sh`:** `run` writes `reports/load/staging-N.md` over the last report of the same size (it overwrote October's; restored from git here); and `down`'s `wrangler delete` printed an authentication error while listing KV namespaces (the token has no Workers KV right). The Worker was deleted anyway, checked through the API; `down` should check that itself and say so. | tiny | light |
| 9 | **Load-test signed-in players** before launch. Staging can't sign in, so this run was all guests, as production won't be. A staging-only test sign-in would let the run measure production's real shape (ops.md: "ops load-tests with the gate on before launch"; the ban gate did run here, for guests' sessions). | medium | full (sign-in) |

Order I'd suggest: 1 and 3 first (small, and they turn a crash into a queue), then 2, then a re-run at 1,000; 4 and 6 before trying 5,000.

## Open questions

- **23 players removed for being away** (`You left that match.` after their socket closed with 4001): the 50 v 50 away rule removes a
  player at their 4th miss (`CrowdMisses`, Nov 4). The generator misses about 3% of its turns on purpose, so four misses in one game by
  chance is very unlikely. Either the generator doesn't pick on some team turns (a generator bug) or picks were lost (a server bug).
  The Lobby Durable Object also showed 41 errors in analytics with nothing in its logs. Item 7.
- **Did D1's throttle change since October?** October's database queued its 11 statements per arrival (and took 15 s); tonight's
  answered fast and refused. The error text is the "resources in a 10 second window" one; whether that limit is new or simply reached
  now, the fix is the same: fewer statements.

## How the numbers were read

- **Players' side:** the generator's timings (`scripts/load/metrics.ts`), merged from both processes. `http X` is the time from
  sending to the full answer; `server X` is the server's own `Server-Timing` (missing on the 500s, which is why `server me` has 439
  samples and `http me` 1,000).
- **The generator's "Server counters" section is one Worker instance's view.** `/api/ops/stats` counts in each instance's memory, and
  the end-of-run read lands on one of many: it saw 3,552 D1 reads, while D1's own analytics show 43,428 for the run. Use D1's
  analytics (below) for totals.
- **Cloudflare's side:** the Workers Observability query API (error lines by message and path) and the GraphQL Analytics API
  (`workersInvocationsAdaptive`, `durableObjectsInvocationsAdaptiveGroups`, `durableObjectsPeriodicGroups`,
  `d1AnalyticsAdaptiveGroups`), read after the run with the staging token's analytics rights. Staging's Durable Object namespaces were
  told apart from production's by listing the account's current namespaces (staging's were gone).
- **Per-call statement counts:** a local `wrangler dev` with `OPS_STATS`, one guest, one call at a time (a single instance, so its
  counters are complete).
- One warm-up `GET /api/me` ran before the run, so the new database's first schema creation wasn't counted in it.
