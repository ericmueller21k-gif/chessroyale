# A whole season of fair play (simulated)

Every rule at once over a season: `packages/sim/scripts/fairplay-season-sim.ts` (`SEASON=1` on the 1 v 1 sim); tables by
`fairplay-season-report.ts`. The sim compares rules. It gives no honest rate for real people: its honest players are simulated two ways,
"human-like" (Maia-3, which flatters the 1 v 1 check) and "Stockfish-like" (which reads more like an engine than people do).

How it was checked, its assumptions and what came of it: [the decision](../docs/decisions/2027-01-01-season-sim.md) and the lane's page, `notes/anticheat/season.md` on `claude/director-notes`.

## Full seasons: ranked 1 v 1 and 50 v 50

90 days, a person deciding 10 cases a day and always right (in "nobody" and "allnobody", nobody decides). "all": the 1 v 1 lane's 4-game
way out and its lock, a review from the newest matches' average, a position searched once a match with one search, on watch only matches
scoring 2 or more, and each player's two highest matches first. One seed a column: 11 players or fewer of each kind at 3%.

**What honest people outside the pool meet**

|  | all, 3% engine users, human-like honest players (1 × 2,000) | all, 3% engine users, Stockfish-like honest players (1 × 2,000) | allnobody, 3% engine users, human-like honest players (1 × 2,000) | nobody, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, Stockfish-like honest players (1 × 2,000) | today, 10% engine users, human-like honest players (1 × 2,000) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 v 1 games against an engine user using it, per 100 | 0.9 | 0.6 | 0.8 | 0.9 | 0.6 | 0.7 | 1.8 |
| the same in the last 30 days | 0.9 | 0.7 | 0.7 | 0.9 | 0.5 | 0.7 | 1.3 |
| with the engine on half the moves or more, per 100 | 0.3 | 0.2 | 0.2 | 0.4 | 0.2 | 0.1 | 0.6 |
| 50 v 50 matches with an engine user in the last 8, per 100 | 25.5 | 19.1 | 22.8 | 43.1 | 17.1 | 16 | 38.1 |
| engine users who finish ahead of an honest player, a match | 0.4 | 0.3 | 0.4 | 0.6 | 0.2 | 0.3 | 0.8 |

**The way out: games with engine help outside the pool, and honest games inside it**

|  | all, 3% engine users, human-like honest players (1 × 2,000) | all, 3% engine users, Stockfish-like honest players (1 × 2,000) | allnobody, 3% engine users, human-like honest players (1 × 2,000) | nobody, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, Stockfish-like honest players (1 × 2,000) | today, 10% engine users, human-like honest players (1 × 2,000) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| helped 1 v 1 games against honest people, per engine user | 72.5 | 50.6 | 64.5 | 74 | 49.4 | 56.8 | 42.3 |
| those per 100 honest 1 v 1 games | 0.9 | 0.6 | 0.8 | 0.9 | 0.6 | 0.7 | 1.8 |
| honest 1 v 1 games played inside the pool, in all | 15 | 5,257 | 0 | 84 | 15 | 5,723 | 5 |
| an honest pooled player's 1 v 1 games inside, middle | 5 | 18 | never | 20 | 15 | 29 | 5 |

**Honest players**

|  | all, 3% engine users, human-like honest players (1 × 2,000) | all, 3% engine users, Stockfish-like honest players (1 × 2,000) | allnobody, 3% engine users, human-like honest players (1 × 2,000) | nobody, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, Stockfish-like honest players (1 × 2,000) | today, 10% engine users, human-like honest players (1 × 2,000) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ever in the pool | 2 of 1939 (0.1%) | 215 of 1939 (11.1%) | 0 of 1939 (0%) | 2 of 1939 (0.1%) | 1 of 1939 (0.1%) | 174 of 1939 (9%) | 1 of 1800 (0.1%) |
| days there, middle / longest | 3 / 5 | 6 / 17 | never / 0 | 11 / 19 | 14 / 14 | 12 / 28 | 4 / 4 |
| pooled twice or more | 0 | 26 | 0 | 0 | 0 | 11 | 0 |
| ever locked | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ever in review | 0.1% | 0.2% | 0.1% | 14.2% | 16.5% | 28.5% | 18.1% |

**Engine users: out of honest people's way (pooled or banned), middle day after joining, and how many within the season**

|  | all, 3% engine users, human-like honest players (1 × 2,000) | all, 3% engine users, Stockfish-like honest players (1 × 2,000) | allnobody, 3% engine users, human-like honest players (1 × 2,000) | nobody, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, Stockfish-like honest players (1 × 2,000) | today, 10% engine users, human-like honest players (1 × 2,000) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Every move, settled account | 1; 10 of 11 | 0; 10 of 11 | 1; 11 of 11 | 5; 9 of 11 | 1; 11 of 11 | 2; 10 of 11 | 2; 35 of 36 |
| Every move, new account | 1; 6 of 6 | 2; 6 of 6 | 3; 6 of 6 | 8; 4 of 6 | 2; 6 of 6 | 3; 6 of 6 | 1; 20 of 20 |
| 2nd or 3rd choice, every move | never; 0 of 5 | never; 1 of 5 | never; 2 of 5 | never; 1 of 5 | 72; 3 of 5 | 15; 4 of 5 | 15; 13 of 16 |
| 40% of moves | never; 1 of 5 | 5; 3 of 5 | 74; 4 of 5 | 7; 3 of 5 | 29; 3 of 5 | 33; 3 of 5 | 54; 8 of 16 |
| 30% of moves | never; 2 of 5 | never; 1 of 5 | never; 1 of 5 | never; 1 of 5 | 14; 4 of 5 | never; 2 of 5 | 47; 10 of 16 |
| 20% of moves | never; 1 of 3 | never; 0 of 3 | never; 0 of 3 | never; 0 of 3 | never; 1 of 3 | never; 0 of 3 | never; 5 of 12 |
| A run of 2 to 8 moves in most games | never; 0 of 8 | never; 0 of 8 | never; 1 of 8 | never; 0 of 8 | 70; 4 of 8 | 48; 4 of 8 | never; 12 of 28 |
| Hard moments only | 72; 3 of 5 | 42; 4 of 5 | 13; 5 of 5 | never; 1 of 5 | 84; 3 of 5 | 10; 4 of 5 | 7; 13 of 16 |
| Every move in 1 game of 3 | 5; 5 of 5 | 5; 5 of 5 | 3; 5 of 5 | 15; 3 of 5 | 6; 5 of 5 | 8; 5 of 5 | 1; 16 of 16 |
| Every move, a 2400+ player | 1; 2 of 2 | 4; 2 of 2 | 6; 2 of 2 | never; 0 of 2 | 2; 2 of 2 | 16; 1 of 2 | 2; 7 of 8 |
| Every move, stops while pooled, starts again | 1; 3 of 3 | 2; 3 of 3 | 4; 2 of 3 | never; 1 of 3 | 2; 3 of 3 | 28; 2 of 3 | 2; 10 of 10 |
| Every move, loses on purpose while pooled | 0; 2 of 2 | 0; 2 of 2 | 0; 2 of 2 | 0; 2 of 2 | 0; 2 of 2 | 0; 2 of 2 | 1; 6 of 6 |

**The pool and the people who read cases, a day after the first week, for this many players**

|  | all, 3% engine users, human-like honest players (1 × 2,000) | all, 3% engine users, Stockfish-like honest players (1 × 2,000) | allnobody, 3% engine users, human-like honest players (1 × 2,000) | nobody, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, human-like honest players (1 × 2,000) | today, 3% engine users, Stockfish-like honest players (1 × 2,000) | today, 10% engine users, human-like honest players (1 × 2,000) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| in the pool (honest) | 1.4 (0.1) | 22.6 (20.8) | 26.2 (0) | 18.2 (0.4) | 1.3 (0.2) | 29 (25.7) | 5.6 (0) |
| pool games against a resident | 94.2% | 36.7% | 45.3% | 57% | 88.7% | 33.4% | 67.6% |
| a pooled search's wait, seconds | 65 | 64 | 64 | 65 | 65 | 64 | 65 |
| new cases for a person (honest) | 0.2 (0) | 1.4 (1.2) | 0.3 (0) | 3.5 (3.1) | 5.8 (5.4) | 11.8 (11.4) | 7.1 (5.7) |
| most in one day | 5 | 5 | 4 | 17 | 20 | 33 | 28 |
| 1 v 1 sides asked for / read on the host | 2,767 / 588 | 3,442 / 588 | 2,796 / 588 | 2,768 / 588 | 2,634 / 588 | 3,376 / 588 | 2,576 / 588 |
| the crowd's searches asked for / made | 1,598 / 130 | 3,128 / 151 | 1,766 / 129 | 60,129 / 499 | 53,074 / 499 | 62,484 / 499 | 51,631 / 499 |

## The crowd's deep check by itself

50 v 50 only, every engine user cheating there, nobody deciding reviews. The check runs every 15 minutes, as the server's does.

5,000 players, 60 days, 500 searches a day. Names: players read a run; "watch2" on watch only matches scoring 2 or more, "watch0" every
match; "oldorder" today's reading order; the last number is the most real people in a room. All but "today" have both search fixes and the fairer review.

| Rules | Engine users | Honest players | Seeds | Asked a day per 1,000 | Made a day per 1,000 | On honest players | Every-move users out by 3 / 5 / 10 matches | Middle one out after, matches / days | Part-time users out | Honest pooled | Honest reviewed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| crowd500-today-20 | 3% | human-like | 1 | 37,545 | 111 | 80.9% | 7.3% / 9.1% / 27.3% of 55 | 41 / 45 | 0% of 90 | 0 of 4852 | 12.2% |
| crowd500-today-20 | 3% | Stockfish-like | 1 | 42,816 | 111 | 84.3% | 5.4% / 10.7% / 25% of 56 | 27 / 23 | 1.1% of 90 | 0 of 4852 | 24.3% |
| run40-watch0-20 | 3% | human-like | 3 | 7,118 | 111 | 79.8% | 39.5% / 62.2% / 93.6% of 172 | 4 / 4 | 18.9% of 270 | 0 of 14556 | 0.1% |
| run40-watch0-20 | 3% | Stockfish-like | 1 | 7,527 | 111 | 82.2% | 40.4% / 66.7% / 93% of 57 | 4 / 4 | 11.1% of 90 | 0 of 4852 | 0.4% |
| run40-watch2-100 | 3% | human-like | 1 | 1,038 | 95 | 75.6% | 68.3% / 90% / 100% of 60 | 3 / 3 | 24.4% of 90 | 0 of 4852 | 0% |
| run40-watch2-20 | 3% | human-like | 3 | 1,107 | 111 | 79.6% | 45.7% / 72.8% / 98.3% of 173 | 4 / 3 | 17% of 270 | 1 of 14556 | 0.1% |
| run40-watch2-20 | 3% | Stockfish-like | 1 | 1,376 | 111 | 85.2% | 39% / 69.5% / 96.6% of 59 | 4 / 5 | 15.6% of 90 | 0 of 4852 | 0.3% |
| run8-watch0-20 | 3% | human-like | 3 | 7,102 | 92 | 78.4% | 41.2% / 62.9% / 94.7% of 170 | 4 / 3 | 16.7% of 270 | 0 of 14556 | 0.1% |
| run8-watch0-20 | 3% | Stockfish-like | 1 | 7,441 | 107 | 82.3% | 37.3% / 61% / 79.7% of 59 | 4 / 5 | 13.3% of 90 | 0 of 4852 | 0.3% |
| run8-watch2-100 | 3% | human-like | 1 | 1,048 | 47 | 65.3% | 65% / 85% / 100% of 60 | 3 / 3 | 22.2% of 90 | 0 of 4852 | 0% |
| run8-watch2-20 | 3% | human-like | 3 | 1,094 | 91 | 76.7% | 41.3% / 76.2% / 97.7% of 172 | 4 / 3 | 17.4% of 270 | 0 of 14556 | 0.1% |
| run8-watch2-20 | 3% | Stockfish-like | 1 | 1,324 | 101 | 83.7% | 40.4% / 63.2% / 94.7% of 57 | 4 / 5 | 10% of 90 | 0 of 4852 | 0.4% |
| run8-watch2-oldorder-20 | 3% | human-like | 3 | 1,064 | 111 | 59.4% | 37.8% / 74.4% / 94.8% of 172 | 4 / 4 | 13% of 270 | 1 of 14556 | 0.1% |

1,000 players, 90 days, no limit on searches ("made" is what the rules need). "both": a position searched once a match, with one search;
"reuse": only the first; "fixesall": both, and the fairer review; x2.3: about 3 matches a player a day in place of 1.3; "min2": the cheaper watch.

| Rules | Engine users | Honest players | Seeds | Asked a day per 1,000 | Made a day per 1,000 | On honest players | Every-move users out by 3 / 5 / 10 matches | Middle one out after, matches / days | Part-time users out | Honest pooled | Honest reviewed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| crowdall-today-100 | 1% | human-like | 1 | 40,076 | 41,562 | 99.4% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 15.9% |
| crowdall-today-100 | 1% | Stockfish-like | 1 | 46,604 | 48,016 | 99.4% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 29.6% |
| crowdall-today-100 | 3% | human-like | 2 | 39,997 | 40,984 | 96.7% | 91.7% / 100% / 100% of 24 | 2 / 2 | 13.9% of 36 | 0 of 1942 | 14.3% |
| crowdall-today-100 | 3% | Stockfish-like | 2 | 45,231 | 46,899 | 97.1% | 66.7% / 95.8% / 100% of 24 | 3 / 2 | 19.4% of 36 | 0 of 1942 | 31% |
| crowdall-today-100 | 10% | human-like | 2 | 39,974 | 41,385 | 90.2% | 82.3% / 96.2% / 100% of 79 | 2 / 1 | 16.7% of 120 | 0 of 1800 | 16.7% |
| crowdall-today-100 | 10% | Stockfish-like | 1 | 43,944 | 46,052 | 92.5% | 87.2% / 100% / 100% of 39 | 2 / 1 | 16.7% of 60 | 0 of 900 | 29.3% |
| crowdall-today-20 | 1% | human-like | 1 | 42,833 | 44,298 | 99.5% | 33.3% / 100% / 100% of 3 | 4 / 2 | 14.3% of 7 | 1 of 991 | 18.1% |
| crowdall-today-20 | 1% | Stockfish-like | 1 | 47,761 | 49,313 | 99.4% | 100% / 100% / 100% of 3 | 2 / 3 | 28.6% of 7 | 0 of 991 | 32.1% |
| crowdall-today-20 | 3% | human-like | 2 | 42,143 | 43,249 | 96.6% | 91.7% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 18.9% |
| crowdall-today-20 | 3% | Stockfish-like | 2 | 47,927 | 50,187 | 97% | 87.5% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 33.3% |
| crowdall-today-20 | 10% | human-like | 2 | 41,273 | 42,915 | 90.6% | 88.6% / 97.5% / 100% of 79 | 2 / 2 | 19.2% of 120 | 0 of 1800 | 19.7% |
| crowdall-today-20 | 10% | Stockfish-like | 1 | 49,892 | 51,947 | 92.5% | 80% / 100% / 100% of 40 | 2 / 1 | 15% of 60 | 0 of 900 | 33.8% |
| crowdall-reuse-100 | 1% | human-like | 1 | 40,076 | 2,333 | 97.3% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 15.9% |
| crowdall-reuse-100 | 1% | Stockfish-like | 1 | 46,604 | 2,576 | 98.8% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 29.6% |
| crowdall-reuse-100 | 3% | human-like | 2 | 39,997 | 2,547 | 77.8% | 91.7% / 100% / 100% of 24 | 2 / 2 | 13.9% of 36 | 0 of 1942 | 14.3% |
| crowdall-reuse-100 | 3% | Stockfish-like | 2 | 45,231 | 2,616 | 80.8% | 66.7% / 95.8% / 100% of 24 | 3 / 2 | 19.4% of 36 | 0 of 1942 | 31% |
| crowdall-reuse-100 | 10% | human-like | 2 | 39,974 | 2,822 | 53.2% | 82.3% / 96.2% / 100% of 79 | 2 / 1 | 16.7% of 120 | 0 of 1800 | 16.7% |
| crowdall-reuse-100 | 10% | Stockfish-like | 1 | 43,944 | 2,954 | 67.4% | 87.2% / 100% / 100% of 39 | 2 / 1 | 16.7% of 60 | 0 of 900 | 29.3% |
| crowdall-reuse-20 | 1% | human-like | 1 | 42,833 | 8,465 | 99.1% | 33.3% / 100% / 100% of 3 | 4 / 2 | 14.3% of 7 | 1 of 991 | 18.1% |
| crowdall-reuse-20 | 1% | Stockfish-like | 1 | 47,761 | 9,093 | 98.9% | 100% / 100% / 100% of 3 | 2 / 3 | 28.6% of 7 | 0 of 991 | 32.1% |
| crowdall-reuse-20 | 3% | human-like | 2 | 42,143 | 8,501 | 89.7% | 91.7% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 18.9% |
| crowdall-reuse-20 | 3% | Stockfish-like | 2 | 47,927 | 9,346 | 91.9% | 87.5% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 33.3% |
| crowdall-reuse-20 | 10% | human-like | 2 | 41,273 | 8,725 | 76.8% | 88.6% / 97.5% / 100% of 79 | 2 / 2 | 19.2% of 120 | 0 of 1800 | 19.7% |
| crowdall-reuse-20 | 10% | Stockfish-like | 1 | 49,892 | 9,773 | 83.6% | 80% / 100% / 100% of 40 | 2 / 1 | 15% of 60 | 0 of 900 | 33.8% |
| crowdall-both-100 | 1% | human-like | 1 | 8,231 | 469 | 97.3% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 15.9% |
| crowdall-both-100 | 1% | Stockfish-like | 1 | 9,532 | 518 | 98.8% | 100% / 100% / 100% of 3 | 2 / 2 | 14.3% of 7 | 0 of 991 | 29.6% |
| crowdall-both-100 | 3% | human-like | 2 | 8,190 | 511 | 77.7% | 91.7% / 100% / 100% of 24 | 2 / 2 | 13.9% of 36 | 0 of 1942 | 14.3% |
| crowdall-both-100 | 3% | Stockfish-like | 2 | 9,300 | 528 | 80.8% | 66.7% / 95.8% / 100% of 24 | 3 / 2 | 19.4% of 36 | 0 of 1942 | 31% |
| crowdall-both-100 | 10% | human-like | 2 | 8,157 | 566 | 53.2% | 82.3% / 96.2% / 100% of 79 | 2 / 1 | 16.7% of 120 | 0 of 1800 | 16.7% |
| crowdall-both-100 | 10% | Stockfish-like | 1 | 8,993 | 592 | 67.4% | 87.2% / 100% / 100% of 39 | 2 / 1 | 16.7% of 60 | 0 of 900 | 29.3% |
| crowdall-both-20 | 1% | human-like | 1 | 8,772 | 1,696 | 99.1% | 33.3% / 100% / 100% of 3 | 4 / 2 | 14.3% of 7 | 1 of 991 | 18.1% |
| crowdall-both-20 | 1% | Stockfish-like | 1 | 9,754 | 1,821 | 98.9% | 100% / 100% / 100% of 3 | 2 / 3 | 28.6% of 7 | 0 of 991 | 32.1% |
| crowdall-both-20 | 3% | human-like | 2 | 8,626 | 1,704 | 89.7% | 91.7% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 18.9% |
| crowdall-both-20 | 3% | Stockfish-like | 2 | 9,785 | 1,874 | 91.9% | 87.5% / 100% / 100% of 24 | 2 / 1 | 13.9% of 36 | 0 of 1942 | 33.3% |
| crowdall-both-20 | 10% | human-like | 2 | 8,429 | 1,750 | 76.8% | 88.6% / 97.5% / 100% of 79 | 2 / 2 | 19.2% of 120 | 0 of 1800 | 19.7% |
| crowdall-both-20 | 10% | Stockfish-like | 1 | 10,202 | 1,960 | 83.6% | 80% / 100% / 100% of 40 | 2 / 1 | 15% of 60 | 0 of 900 | 33.8% |
| fixesall-x1-100 | 3% | human-like | 2 | 7,363 | 360 | 70.4% | 95.8% / 100% / 100% of 24 | 2 / 2 | 19.4% of 36 | 0 of 1942 | 0.1% |
| fixesall-x1-100 | 3% | Stockfish-like | 1 | 8,097 | 452 | 73.9% | 58.3% / 83.3% / 100% of 12 | 3 / 2 | 16.7% of 18 | 0 of 971 | 0.7% |
| fixesall-x1-20 | 3% | human-like | 2 | 7,634 | 1,141 | 87.6% | 91.7% / 100% / 100% of 24 | 2 / 2 | 11.1% of 36 | 0 of 1942 | 0.1% |
| fixesall-x1-20 | 3% | Stockfish-like | 1 | 8,312 | 1,258 | 89% | 75% / 100% / 100% of 12 | 2 / 3 | 16.7% of 18 | 0 of 971 | 0.7% |
| fixesall-x1-4 | 3% | human-like | 2 | 7,754 | 4,220 | 95.4% | 87.5% / 100% / 100% of 24 | 2 / 2 | 16.7% of 36 | 0 of 1942 | 0.3% |
| fixesall-x1-4 | 3% | Stockfish-like | 1 | 8,241 | 4,471 | 96% | 91.7% / 100% / 100% of 12 | 2 / 1 | 16.7% of 18 | 0 of 971 | 0.5% |
| fixesall-x2.3-100 | 3% | human-like | 2 | 18,754 | 845 | 69.7% | 83.3% / 100% / 100% of 24 | 2 / 0 | 22.2% of 36 | 0 of 1942 | 0.2% |
| fixesall-x2.3-100 | 3% | Stockfish-like | 1 | 19,614 | 912 | 72% | 91.7% / 91.7% / 100% of 12 | 2 / 0 | 27.8% of 18 | 0 of 971 | 0.7% |
| fixesall-x2.3-20 | 3% | human-like | 1 | 19,515 | 2,604 | 89.9% | 83.3% / 100% / 100% of 12 | 2 / 0 | 22.2% of 18 | 0 of 971 | 0.3% |
| fixesall-x2.3-20 | 3% | Stockfish-like | 1 | 19,900 | 2,736 | 89.2% | 75% / 100% / 100% of 12 | 2 / 0 | 33.3% of 18 | 0 of 971 | 0.8% |
| fixesall-x2.3-4 | 3% | human-like | 1 | 19,423 | 10,093 | 96.1% | 75% / 91.7% / 100% of 12 | 2 / 0 | 22.2% of 18 | 0 of 971 | 0.4% |
| fixesall-x2.3-4 | 3% | Stockfish-like | 1 | 19,936 | 10,593 | 96.3% | 83.3% / 100% / 100% of 12 | 3 / 1 | 22.2% of 18 | 0 of 971 | 1.5% |
| crowdall-both-min2-fair-100 | 3% | human-like | 1 | 1,116 | 269 | 53.8% | 75% / 91.7% / 100% of 12 | 3 / 3 | 27.8% of 18 | 0 of 971 | 0% |
| crowdall-both-min2-fair-100 | 3% | Stockfish-like | 1 | 1,336 | 353 | 61.5% | 75% / 91.7% / 100% of 12 | 3 / 1 | 27.8% of 18 | 0 of 971 | 0.4% |
| crowdall-both-min2-fair-20 | 3% | human-like | 1 | 1,115 | 489 | 74.6% | 66.7% / 100% / 100% of 12 | 3 / 2 | 38.9% of 18 | 0 of 971 | 0% |
| crowdall-both-min2-fair-20 | 3% | Stockfish-like | 1 | 1,389 | 668 | 80.8% | 50% / 100% / 100% of 12 | 3 / 4 | 11.1% of 18 | 0 of 971 | 0.7% |
