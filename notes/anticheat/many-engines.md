# Engine users on many engines (J5, claude/anticheat-many-engines)

**Hand-off (Jan 1, 07:00Z), job done. Full tables: `reports/anticheat-many-engines.md` on the branch.**
1. **Bar B (the 1 v 1 helper's odds over games in a row, 1 honest run in 50,000) catches 9 in 10 users of a modern Stockfish by game 4.** Half of them by game 2.
2. **Older and very weak engines take longer:** half by game 3 (Stockfish 10), 4 (Ethereal), 5 (Toga, a very weak Stockfish 16), and 46% by game 6 on Glaurung. None of these reaches 9 in 10 by game 6.
3. **Counting engine moves was tried and dropped** (first choice, within 20 centipawns, Eric's trigger then share): at honest bars they catch 1 to 33% after two games, where the odds catch 33 to 89%.
4. **Today's live reading, for comparison:** after two games 37% on Stockfish 19, 3% on Glaurung.
5. **Open:** people read well below their real strength lean the same way every game, so the longer runs need testing on them (the 1 v 1 helper has those people). The bars carry a fitted curve past what was seen.
6. **Files for other lanes:** `reports/anticheat-many-engines/` has the games by random number, with every engine's moves in games 1 to 6 (`games`, `won`, `won-3-6`) and the honest later games (`own-7-on`).
7. **To read it again:** `share.ts` or those files unzipped into one folder (`won` and `won-3-6` joined as `won.jsonl`, `own-7-on` as `own.jsonl`), then `games-to-catch.ts` with `DATA`, `EDGE` and `FLOOR=0`. J4's file is sealed; the director has the key.

## How many games it takes to catch an every-move user (bar B)

The 1 v 1 helper's rule: the odds over the last 2, 3, 4, 5 or 6 games in a row pass a bar that one honest run in 50,000 passes, and the moves past each game's first 8 point to an engine too (1.5 or more). Won positions, only moves and recaptures count, lost ones don't. No bar goes below 0. Each run length has its own bar. Each engine is read by a fit that never met it. 114 people with every engine's moves put into their first 6 games; the bars stand on 142 honest people's 2,772 games.

| Engine on every move | Game 2 | Game 3 | Game 4 | Game 5 | Game 6 | Half caught by | 9 in 10 caught by |
|---|---|---|---|---|---|---|---|
| our judge's own | 96% | 98% | 99% | 99% | 99% | game 2 | game 2 |
| Stockfish 19, full network | 72% | 87% | 94% | 98% | 98% | game 2 | game 4 |
| Stockfish 16, phone | 76% | 89% | 97% | 98% | 99% | game 2 | game 4 |
| Stockfish 10 | 41% | 61% | 79% | 86% | 89% | game 3 | past game 6 |
| Ethereal 12 | 25% | 46% | 62% | 76% | 81% | game 4 | past game 6 |
| Stockfish 16, weak | 18% | 38% | 49% | 57% | 69% | game 5 | past game 6 |
| Toga II 3 | 18% | 32% | 44% | 57% | 63% | game 5 | past game 6 |
| Glaurung 2.2 | 10% | 23% | 30% | 39% | 46% | past game 6 | past game 6 |

- **Honest people:** none of 2,057 to 2,625 runs of each length passed. The bars (8.6, 7.1, 7.3, 0, 0 for 2 to 6 games) come from a curve carried past what was seen.
- **Five run lengths are five chances.** At 1 in 50,000 for all five together: Stockfish 19 62% by game 2 and 92% by game 4; Stockfish 10 half by game 4; Ethereal by game 5; weak Stockfish 16 and Toga by game 6; Glaurung 36% by game 6.
- **Reading the last 2 games alone** (no longer runs) gets 31% of Glaurung's and 46% of Toga's by game 6.
- **Learned openings:** with 8 moves past the book learned in every game, 0.2% of honest runs of 2 pass and 0 of longer ones; with 12, 16% of runs of 2 and 7% of runs of 6.
- **Ranges:** about 9 points either way (114 people). A second way to set the bars (any games of one person, 200 draws each) moves the rows by 7 points at most.
- **Not covered:** people read well below their real strength (new, back after a break, strong at one speed). Their later games lean the same way each time, so longer runs are the risk for them.

`packages/sim/scripts/anticheat-engines/games-to-catch.ts`, `FLOOR=0` (`SPLIT=1` for the five together, `DRAWN=1` for the second way).

## Four rules side by side after two games

Bars that catch none of 2,138 honest pairs of games (132 people) and none of the 10 theory players' 247 pairs; 20 moves or more; every move, won positions included.

| Rule | Bar | Stockfish 19 | Stockfish 16, phone | Stockfish 10 | Ethereal 12 | Stockfish 16, weak | Toga II 3 | Glaurung 2.2 | Honest pairs over it with 4 / 8 learned moves |
|---|---|---|---|---|---|---|---|---|---|
| First choice, share | 76% | 25% | 19% | 8% | 5% | 3% | 4% | 4% | 0.3% / 8.0% |
| Within 20 centipawns, share | 86% | 33% | 31% | 9% | 4% | 6% | 4% | 4% | 0.2% / 3.1% |
| A run of 8 in 10, then the share | 76% | 14% | 14% | 4% | 1% | 3% | 3% | 1% | 0.1% / 4.5% |
| The odds | 0.4 | 87% | 89% | 75% | 57% | 55% | 47% | 33% | 2.1% / 23% |

- **The odds were kept, the other three dropped** (director, Jan 1). Bar B sits higher than this table's, so it catches fewer after two games.
- **Honest people who came closest by the odds:** -4.2 (read at 2319), -5.3 (1293), -6.4 (2026), -6.5 (1222), -7.1 (1000), -7.5 (1472). Their own middle pairs are between -22 and -38.

`four-rules.ts` beside it.

## How it was measured
- **People:** 116 real players from Lichess's September 2026 database (109 at random, 7 improvers), 1,750 games, 17,339 counted moves. Only names the frozen fit never saw; nobody marked or closed.
- **Engine users, all simulated:** each counted position was put to seven engines or settings, and the engine's move takes the person's place on a share of the moves. Every engine gets the same people, positions and habits, so a difference comes from the engine.
- **Bars:** today's (one game 8, two games 11, a run 14), the same for every row.
- **A trap for other lanes:** a planted move outside our judge's best 8 used to be dropped without a word, and the person's own move stayed. That's about 1% of a modern Stockfish's moves and up to 7% of an older engine's. Here the judge scores it, as it does a real pick. The one exception is Stockfish 19's full network: its moves outside the best 8 have no score in the shared files (14 in everyone's first two games) and count as misses.

## Caught after one, two, three and five games
The bars are today's (8 for one game, 11 for two in a row, 14 for a longer run), with the guard: the moves past each game's first four must say so on their own. The honest players were never flagged at these bars.

**Today's reading**

| Engine on every move | Players | Game 1 | Game 2 | Game 3 | Game 5 |
|---|---|---|---|---|---|
| our judge's own | 116 | 30% (22 to 39) | 66% (58 to 74) | 80% (72 to 88) | 88% (82 to 94) |
| Stockfish 19, full network | 116 | 17% (11 to 24) | 37% (28 to 47) | 50% (41 to 59) | 73% (66 to 81) |
| Stockfish 16, phone | 116 | 16% (10 to 23) | 34% (25 to 42) | 47% (37 to 56) | 72% (64 to 81) |
| Stockfish 10 | 116 | 3% (1 to 7) | 10% (5 to 16) | 16% (9 to 24) | 35% (27 to 45) |
| Ethereal 12 | 116 | 3% (1 to 7) | 8% (3 to 13) | 12% (7 to 18) | 27% (19 to 35) |
| Stockfish 16, weak | 116 | 3% (1 to 8) | 6% (3 to 11) | 10% (5 to 16) | 22% (16 to 30) |
| Toga II 3 | 116 | 1% (0 to 3) | 3% (0 to 6) | 5% (2 to 9) | 6% (3 to 11) |
| Glaurung 2.2 | 116 | 1% (0 to 3) | 3% (1 to 7) | 4% (1 to 9) | 5% (2 to 9) |

**`refit+move late`**

| Engine on every move | Players | Game 1 | Game 2 | Game 3 | Game 5 |
|---|---|---|---|---|---|
| our judge's own | 116 | 34% (26 to 43) | 72% (65 to 80) | 83% (76 to 89) | 92% (87 to 97) |
| Stockfish 19, full network | 116 | 26% (18 to 34) | 53% (43 to 63) | 65% (56 to 72) | 80% (73 to 87) |
| Stockfish 16, phone | 116 | 23% (16 to 31) | 45% (35 to 54) | 59% (51 to 68) | 77% (69 to 84) |
| Stockfish 10 | 116 | 11% (5 to 17) | 21% (14 to 28) | 32% (24 to 41) | 48% (40 to 57) |
| Ethereal 12 | 116 | 7% (3 to 12) | 12% (7 to 18) | 21% (15 to 28) | 35% (28 to 44) |
| Stockfish 16, weak | 116 | 9% (4 to 16) | 16% (9 to 22) | 24% (17 to 32) | 37% (28 to 46) |
| Toga II 3 | 116 | 4% (1 to 9) | 10% (5 to 16) | 12% (6 to 18) | 17% (11 to 24) |
| Glaurung 2.2 | 116 | 3% (0 to 6) | 4% (1 to 9) | 6% (2 to 10) | 11% (6 to 17) |

**`refit+move after`**

| Engine on every move | Players | Game 1 | Game 2 | Game 3 | Game 5 |
|---|---|---|---|---|---|
| our judge's own | 116 | 35% (26 to 44) | 72% (64 to 80) | 84% (77 to 91) | 92% (87 to 97) |
| Stockfish 19, full network | 116 | 27% (19 to 34) | 53% (44 to 62) | 66% (57 to 74) | 83% (76 to 90) |
| Stockfish 16, phone | 116 | 24% (16 to 31) | 46% (37 to 55) | 61% (53 to 70) | 77% (68 to 84) |
| Stockfish 10 | 116 | 11% (6 to 17) | 21% (13 to 28) | 33% (25 to 41) | 53% (44 to 63) |
| Ethereal 12 | 116 | 9% (4 to 15) | 13% (7 to 19) | 23% (16 to 31) | 35% (28 to 45) |
| Stockfish 16, weak | 116 | 9% (4 to 16) | 16% (9 to 22) | 25% (17 to 33) | 40% (31 to 48) |
| Toga II 3 | 116 | 5% (2 to 9) | 11% (6 to 17) | 13% (7 to 19) | 23% (16 to 31) |
| Glaurung 2.2 | 116 | 3% (0 to 6) | 5% (2 to 9) | 7% (3 to 12) | 14% (8 to 20) |

## Evidence a move
Natural log of how much likelier the move is from an engine user. Below 0 speaks for the player. The deep search looked at one game in three.

| Engine followed | Counted moves | Our judge's best | Near the best | Called a mistake | Evidence a move, today | `refit+move late` | `refit+move after` |
|---|---|---|---|---|---|---|---|
| The honest people themselves | 17289 | 27% | 45% | 34% | -0.692 | -0.920 | -0.975 |
| Our judge's own best | 17289 | 100% | 100% | 0% | 0.766 | 1.063 | 1.137 |
| Stockfish 19, full network | 17289 | 62% | 83% | 6% | 0.408 | 0.496 | 0.526 |
| Stockfish 16, phone speed | 17289 | 62% | 83% | 6% | 0.408 | 0.499 | 0.528 |
| Stockfish 16, deep search | 5341 | 64% | 84% | 5% | 0.455 | 0.531 | 0.558 |
| Stockfish 10 | 17289 | 52% | 72% | 12% | 0.128 | 0.135 | 0.127 |
| Ethereal 12 | 17289 | 49% | 69% | 14% | 0.051 | 0.032 | 0.029 |
| Stockfish 16 at 2,000 positions a move | 17289 | 46% | 67% | 15% | 0.004 | 0.001 | 0.003 |
| Toga II 3 | 17289 | 43% | 63% | 18% | -0.123 | -0.173 | -0.185 |
| Glaurung 2.2 | 17289 | 40% | 60% | 21% | -0.198 | -0.261 | -0.282 |

## Flagged within about 12 games
Two simulated careers a person; the ranges draw people again.

| Flagged within about 12 games, per 1,000 (95% range, by person) | Today | `refit+move late` | `refit+move after` with the guard |
|---|---|---|---|
| Honest, as they played | 0 of 109 | 0 of 109 | 0 of 109 |
| Honest, 4 / 8 prepared moves planted in every game | 448 / 966 | 414 / 966 | 52 / 974 |
| Our judge's own best, every move | 983 (957 to 1000) | 983 (957 to 1000) | 983 (957 to 1000) |
| Stockfish 19, full network, every move | 948 (905 to 983) | 966 (931 to 991) | 974 (940 to 1000) |
| Stockfish 16, phone speed, every move | 957 (914 to 991) | 966 (931 to 991) | 974 (940 to 1000) |
| Stockfish 10, every move | 862 (793 to 922) | 922 (871 to 966) | 922 (870 to 966) |
| Ethereal 12, every move | 759 (681 to 828) | 862 (793 to 922) | 905 (853 to 957) |
| Stockfish 16 at 2,000 positions a move, every move | 733 (655 to 810) | 845 (776 to 914) | 853 (793 to 914) |
| Toga II 3, every move | 405 (319 to 483) | 681 (586 to 776) | 707 (621 to 784) |
| Glaurung 2.2, every move | 241 (164 to 319) | 517 (431 to 612) | 526 (431 to 612) |
| Our judge's own best, 40% | 578 (496 to 651) | 767 (698 to 836) | 797 (737 to 862) |
| Stockfish 19, full network, 40% | 129 (82 to 181) | 371 (293 to 444) | 414 (332 to 491) |
| Stockfish 16, phone speed, 40% | 181 (125 to 246) | 371 (293 to 448) | 448 (366 to 530) |
| Stockfish 10, 40% | 39 (13 to 65) | 151 (99 to 211) | 168 (116 to 224) |
| Ethereal 12, 40% | 22 (4 to 43) | 52 (22 to 82) | 78 (43 to 116) |
| Stockfish 16 at 2,000 positions a move, 40% | 9 (0 to 22) | 78 (43 to 116) | 91 (56 to 125) |
| Toga II 3, 40% | 9 (0 to 22) | 17 (4 to 34) | 26 (9 to 47) |
| Glaurung 2.2, 40% | 0 (0 to 0) | 4 (0 to 17) | 13 (0 to 30) |
| Stockfish 16, phone: 25% | 13 (0 to 30) | 78 (43 to 121) | 99 (60 to 147) |
| Stockfish 16, phone: 20% | 4 (0 to 13) | 26 (9 to 48) | 39 (17 to 60) |
| Stockfish 16, phone: only when worse | 43 (9 to 86) | 129 (78 to 198) | 138 (78 to 207) |
| Stockfish 16, phone: until comfortably ahead | 948 (905 to 983) | 948 (905 to 983) | 957 (914 to 991) |
| Stockfish 16, phone: 2nd to 5th choice, every move | 302 (220 to 379) | 336 (250 to 414) | 349 (263 to 423) |

- **Until comfortably ahead** costs a cheater nothing in our eyes: found as often as every move, since decided positions aren't counted today.

## The version with no engine's habits (ideas 6d80188b3, `STORED=1 SEAT=flat`)
It reads only what the live check stores and doesn't know how any engine picks between equal moves.

| Flagged within about 12 games, per 1,000 (95% range, by person) | Today | `refit+move late` | `refit+move after` with the guard |
|---|---|---|---|
| Honest, as they played | 0 of 109 | 0 of 109 | 0 of 109 |
| Honest, 4 / 8 prepared moves planted in every game | 448 / 966 | 422 / 974 | 34 / 974 |
| Our judge's own best, every move | 983 (957 to 1000) | 983 (957 to 1000) | 983 (957 to 1000) |
| Stockfish 19, full network, every move | 948 (905 to 983) | 966 (931 to 991) | 983 (957 to 1000) |
| Stockfish 16, phone speed, every move | 957 (914 to 991) | 957 (914 to 991) | 966 (931 to 991) |
| Stockfish 10, every move | 862 (793 to 922) | 905 (845 to 948) | 914 (862 to 957) |
| Ethereal 12, every move | 759 (681 to 828) | 862 (793 to 922) | 905 (845 to 957) |
| Stockfish 16 at 2,000 positions a move, every move | 733 (655 to 810) | 845 (784 to 905) | 853 (793 to 914) |
| Toga II 3, every move | 405 (319 to 483) | 647 (552 to 733) | 690 (603 to 776) |
| Glaurung 2.2, every move | 241 (164 to 319) | 448 (362 to 534) | 526 (431 to 612) |
| Our judge's own best, 40% | 578 (496 to 651) | 698 (629 to 772) | 759 (685 to 836) |
| Stockfish 19, full network, 40% | 129 (82 to 181) | 319 (241 to 397) | 366 (293 to 444) |
| Stockfish 16, phone speed, 40% | 181 (125 to 246) | 349 (276 to 427) | 414 (327 to 487) |
| Stockfish 10, 40% | 39 (13 to 65) | 134 (86 to 185) | 142 (99 to 194) |
| Ethereal 12, 40% | 22 (4 to 43) | 47 (17 to 82) | 69 (39 to 103) |
| Stockfish 16 at 2,000 positions a move, 40% | 9 (0 to 22) | 43 (17 to 69) | 47 (22 to 69) |
| Toga II 3, 40% | 9 (0 to 22) | 13 (0 to 26) | 22 (4 to 43) |
| Glaurung 2.2, 40% | 0 (0 to 0) | 0 (0 to 0) | 4 (0 to 13) |
| Stockfish 16, phone: 25% | 13 (0 to 30) | 60 (30 to 91) | 91 (56 to 134) |
| Stockfish 16, phone: 20% | 4 (0 to 13) | 17 (4 to 34) | 26 (9 to 47) |
| Stockfish 16, phone: only when worse | 43 (9 to 86) | 121 (60 to 181) | 138 (78 to 198) |
| Stockfish 16, phone: until comfortably ahead | 948 (905 to 983) | 948 (905 to 983) | 957 (914 to 991) |
| Stockfish 16, phone: 2nd to 5th choice, every move | 302 (220 to 379) | 319 (233 to 397) | 328 (237 to 401) |

## Not measured
- The deep check, the crowd's reading and the Squads score on these engines.
- Plain recaptures' seconds and other time readings: they don't look at which move was played, so the engine shouldn't matter to them, but nobody has checked.
- Players past Maia's range, careers longer than about 12 games, spikes (the checker has those), and how many real cheaters use anything but a modern Stockfish.

The checker (J8) has its own block on other people, with its own bars. The two aren't to be mixed.
