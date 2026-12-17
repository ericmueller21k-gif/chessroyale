# Load test: staging-1000-dec (the generator's own output)

2026-12-17T07:59:00.776Z · https://chessroyale-staging.eric-mueller21k.workers.dev · 1000 players over 60 s · crowd · session 300 s · 6.1 min
Generator: 2 Node processes, CPU peak 21% of a core (each)

## Players

| Measure | n | p50 | p90 | p99 | max |
| --- | ---: | ---: | ---: | ---: | ---: |
| http events | 2592 | 120 ms | 165 ms | 256 ms | 506 ms |
| http heartbeat | 2872 | 100 ms | 120 ms | 192 ms | 398 ms |
| http live | 957 | 131 ms | 211 ms | 525 ms | 753 ms |
| http me | 1000 | 433 ms | 632 ms | 941 ms | 1197 ms |
| http play | 439 | 286 ms | 423 ms | 677 ms | 1021 ms |
| http quests | 439 | 277 ms | 661 ms | 816 ms | 926 ms |
| http status | 2592 | 55 ms | 67 ms | 180 ms | 371 ms |
| pickRtt | 2403 | 42 ms | 60 ms | 104 ms | 1746 ms |
| playToCode | 323 | 312 ms | 488 ms | 713 ms | 1021 ms |
| playToLobby | 323 | 917 ms | 1253 ms | 1710 ms | 2044 ms |
| queueWait | 323 | 10.2 s | 19.6 s | 59.0 s | 59.1 s |
| server events | 2547 | 87 ms | 124 ms | 155 ms | 277 ms |
| server heartbeat | 2843 | 68 ms | 79 ms | 126 ms | 266 ms |
| server live | 656 | 114 ms | 179 ms | 452 ms | 710 ms |
| server me | 439 | 462 ms | 639 ms | 780 ms | 832 ms |
| server play | 323 | 271 ms | 402 ms | 607 ms | 942 ms |
| server quests | 107 | 562 ms | 717 ms | 769 ms | 777 ms |
| server status | 2592 | 28 ms | 33 ms | 47 ms | 84 ms |
| wsOpen | 346 | 464 ms | 676 ms | 843 ms | 968 ms |

Counts: msgsOut 4159 · msgsIn 559658 · playersFailed 677 · chatNo typed 246 · hostScores 64 · wsDropped 23 · end error 23 · end timeUp 300

Errors: me 500 Something went wrong. Try again. (561) · quests 500 Something went wrong. Try again. (332) · play 500 Something went wrong. Try again. (116) · live 500 Something went wrong. Try again. (301) · events 500 Something went wrong. Try again. (45) · heartbeat 500 Something went wrong. Try again. (29) · lobby error: You left that match. (23)

## Server counters

D1 statements: 3552 reads, 262 writes (0.04 writes per player per minute; 0.7 writes/s)

| D1 statement | count | per player per min |
| --- | ---: | ---: |
| SELECT sessions | 1170 | 0.19 |
| SELECT wallets | 249 | 0.04 |
| SELECT results | 249 | 0.04 |
| SELECT event_payouts | 249 | 0.04 |
| SELECT ranked_conduct | 221 | 0.04 |
| SELECT ranked_modes | 170 | 0.03 |
| SELECT users | 103 | 0.02 |
| SELECT chat_mod_log | 102 | 0.02 |
| SELECT ranked_1v1 | 102 | 0.02 |
| SELECT welcome_crates | 99 | 0.02 |
| INSERT users | 72 | 0.01 |
| SELECT quest_progress | 69 | 0.01 |
| SELECT fairplay_cases | 68 | 0.01 |
| SELECT fairplay_devices | 66 | 0.01 |
| SELECT quest_days | 64 | 0.01 |
| INSERT quests | 54 | 0.01 |
| INSERT sessions | 52 | 0.01 |
| SELECT inventory | 51 | 0.01 |
| SELECT equipped | 51 | 0.01 |
| SELECT chat_picks | 51 | 0.01 |
| SELECT items | 51 | 0.01 |
| SELECT equipped_items | 51 | 0.01 |
| SELECT ranked_1v1_games | 51 | 0.01 |
| SELECT rank_protection | 51 | 0.01 |
| SELECT ledger | 51 | 0.01 |
| SELECT series_crates | 48 | 0.01 |
| SELECT boss_tokens | 48 | 0.01 |
| SELECT boss_crates | 48 | 0.01 |
| UPDATE users | 44 | 0.01 |
| SELECT event_entries | 18 | 0.00 |
| INSERT quest_days | 18 | 0.00 |
| DELETE quest_games | 18 | 0.00 |
| INSERT ops_errors | 4 | 0.00 |
| SELECT meta | 1 | 0.00 |

| Route | requests | mean ms |
| --- | ---: | ---: |
| GET /api/events | 372 | 55.4 |
| GET /api/live | 290 | 62.9 |
| GET /api/status | 158 | 7.6 |
| POST /api/play | 68 | 252.2 |
| GET /api/me | 44 | 479.1 |
| GET /api/quests | 14 | 546.2 |
| GET /api/lobby/:code/ws | 1 | 186.0 |

Calls: 
