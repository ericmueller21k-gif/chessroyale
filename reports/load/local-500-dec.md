# Load test: local-500-dec

## What this run shows (ops, Dec 18)

A local run only: `npx wrangler dev` with the load-test switches (DEPLOY.md, "Load testing"), one process with a local SQLite D1 that
never throttles, so the timings are this machine's and the D1 overload staging hit can't happen here. Its use is the statement counts
and anything that breaks with D1 healthy. It ran this branch, with item 1 of `staging-1000-dec.md` fixed.

- **496 of 500 got into a match.** The 4 failures were `POST /api/play` cut off by wrangler's local proxy ("Network connection lost"),
  a local dev error with nothing in the Worker's own logs.
- **The first choke point is the arrival path, as on staging.** Server time p50 / p90: `/api/me` 593 ms / 2.2 s, `/api/play` 642 ms /
  2.2 s, `/api/quests` 676 ms / 2.2 s, while the heartbeat took 1 ms / 31 ms and moves came back in 26 ms / 117 ms. A player waited
  8.3 s at p90 for `/api/me`, queued behind other arrivals' D1 work.
- **D1:** 39,037 statements (34,736 reads, 4,301 writes), about 78 per player over the 4 minutes, most of them on arrival.
- **The biggest steady cost is the session read:** `SELECT sessions` 3.35 per player per minute. `userFromToken` has no cache, and
  `/api/events` (every minute) reads the session through it each time. The presence and ban-gate reads are cached.
- **No one was removed for being away** (0 of 496). On staging, Dec 17, 23 of 323 were. Each of those 23 had one socket close, the
  server's own removal (`wsDropped 23` = `end error 23`), so they were removed while connected, not lost on a reconnect. With D1 healthy
  here it didn't happen, so it is tied to the overloaded run. Item 7 stays open for the next staging run.

## The generator's output

2026-12-18T01:46:30.288Z · http://localhost:8787 · 500 players over 20 s · crowd · session 200 s · 4.0 min
Generator: 2 Node processes, CPU peak 26% of a core (each)

## Players

| Measure | n | p50 | p90 | p99 | max |
| --- | ---: | ---: | ---: | ---: | ---: |
| http events | 1988 | 36 ms | 1027 ms | 7041 ms | 7515 ms |
| http heartbeat | 2976 | 63 ms | 858 ms | 4431 ms | 6850 ms |
| http live | 951 | 862 ms | 4374 ms | 7230 ms | 7243 ms |
| http me | 500 | 1011 ms | 8262 ms | 9217 ms | 9365 ms |
| http play | 500 | 2799 ms | 4761 ms | 8299 ms | 9165 ms |
| http quests | 500 | 891 ms | 2997 ms | 6467 ms | 6670 ms |
| http status | 1988 | 32 ms | 1034 ms | 6830 ms | 7298 ms |
| pickRtt | 2454 | 26 ms | 117 ms | 479 ms | 1234 ms |
| playToCode | 496 | 2853 ms | 4761 ms | 8299 ms | 9165 ms |
| playToLobby | 496 | 7610 ms | 8912 ms | 11.9 s | 12.7 s |
| queueWait | 496 | 5837 ms | 51.2 s | 54.3 s | 54.3 s |
| server events | 1988 | 4 ms | 22 ms | 339 ms | 347 ms |
| server heartbeat | 2976 | 1 ms | 31 ms | 76 ms | 171 ms |
| server live | 951 | 8 ms | 683 ms | 884 ms | 885 ms |
| server me | 500 | 593 ms | 2208 ms | 2495 ms | 2498 ms |
| server play | 496 | 642 ms | 2183 ms | 2198 ms | 2213 ms |
| server quests | 500 | 676 ms | 2181 ms | 2464 ms | 2475 ms |
| server status | 1988 | 0 ms | 1 ms | 36 ms | 56 ms |
| wsOpen | 496 | 1607 ms | 3526 ms | 3828 ms | 5224 ms |

Counts: msgsOut 4895 · msgsIn 644017 · playersFailed 4 · chatNo typed 280 · end timeUp 496 · hostScores 64

Errors: play 500  (4)

## Server counters

D1 statements: 34736 reads, 4301 writes (2.14 writes per player per minute; 17.9 writes/s)

| D1 statement | count | per player per min |
| --- | ---: | ---: |
| SELECT sessions | 6726 | 3.35 |
| SELECT wallets | 2996 | 1.49 |
| SELECT results | 2501 | 1.25 |
| SELECT ranked_conduct | 1996 | 0.99 |
| SELECT users | 1993 | 0.99 |
| SELECT quest_progress | 1500 | 0.75 |
| INSERT quests | 1500 | 0.75 |
| SELECT ranked_modes | 1496 | 0.75 |
| SELECT chat_mod_log | 1496 | 0.75 |
| SELECT event_payouts | 1488 | 0.74 |
| SELECT welcome_crates | 1000 | 0.50 |
| SELECT ranked_1v1 | 1000 | 0.50 |
| SELECT quest_days | 1000 | 0.50 |
| SELECT inventory | 996 | 0.50 |
| SELECT equipped | 996 | 0.50 |
| SELECT chat_picks | 996 | 0.50 |
| SELECT equipped_items | 996 | 0.50 |
| SELECT fairplay_cases | 992 | 0.49 |
| SELECT fairplay_devices | 992 | 0.49 |
| UPDATE users | 505 | 0.25 |
| INSERT users | 500 | 0.25 |
| INSERT sessions | 500 | 0.25 |
| SELECT items | 500 | 0.25 |
| SELECT ranked_1v1_games | 500 | 0.25 |
| SELECT rank_protection | 500 | 0.25 |
| SELECT ledger | 500 | 0.25 |
| SELECT series_crates | 500 | 0.25 |
| SELECT boss_tokens | 500 | 0.25 |
| SELECT boss_crates | 500 | 0.25 |
| INSERT quest_days | 500 | 0.25 |
| DELETE quest_games | 500 | 0.25 |
| CREATE schema | 173 | 0.09 |
| ALTER schema | 108 | 0.05 |
| SELECT event_entries | 55 | 0.03 |
| SELECT queue_waits | 18 | 0.01 |
| INSERT queue_waits | 5 | 0.00 |
| SELECT meta | 1 | 0.00 |
| DROP schema | 1 | 0.00 |
| SELECT pragma_table_info | 1 | 0.00 |
| UPDATE events | 1 | 0.00 |
| UPDATE event_payouts | 1 | 0.00 |
| UPDATE tower_runs | 1 | 0.00 |
| INSERT meta | 1 | 0.00 |
| SELECT invites | 1 | 0.00 |
| DELETE live_lobbies | 1 | 0.00 |
| DELETE queue_waits | 1 | 0.00 |
| DELETE invites | 1 | 0.00 |
| DELETE friend_requests | 1 | 0.00 |
| DELETE friend_limits | 1 | 0.00 |

| Route | requests | mean ms |
| --- | ---: | ---: |
| GET /api/live | 3927 | 47.2 |
| GET /api/status | 1988 | 1.3 |
| GET /api/events | 1988 | 15.9 |
| GET /api/me | 500 | 849.3 |
| GET /api/quests | 500 | 866.0 |
| POST /api/play | 496 | 951.6 |
| GET /api/lobby/:code/ws | 496 | 541.8 |

Calls: hub.seen 60 · hub.arrive 1543 · mm.next 496 · mm.batch 93 · mm.create 5 · lobby.persist 3550 · live.report 111 · hub.report 111 · mm.reserve 92 · lobby.persistWithLast 1628 · hub.counts 263
