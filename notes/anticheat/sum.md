# Adding up (J2, claude/anticheat-sum)

**Handoff (Jan 1, 02:40Z, final)**
1. **No sum of these readings beats the best single one by a gain clear of chance that also holds up.** Two were tried frozen on unseen people, `added` (July and October) and `two keys` (October). Both failed the rules written beforehand.
2. The five readings are nearly one: among honest people the refit goes with three of the other four at 0.74 to 0.97 after 10 games, in all three months.
3. **The baseline for case readers A and B is one reading: the refit from the 5th judged move on.** With about 1 in 100 honest people over, it finds 52% (August), 50% (July) and 73% (October) of the five faint kinds after 10 games.
4. Which moves are read matters far more than how they're added. Anything that counts a game's first 4 judged moves flags honest people who prepare 2 moves in every game.
5. For J1's file: averaging the odds does no better than that one reading, and did worse on October's people (-24 points, range -28 to 3). Averaging is the director's decision and stays; the refit alone would be simpler.
6. The deep check adds little of its own (59 sides with engine moves, 60 honest ones).
7. July was run again by the duel lane with every engine move filled in, and `added` still fails.
8. Code: `packages/sim/scripts/anticheat-sum/`: `sum.ts` (the table; every rule and verdict in its header), `plain.ts`, `deep-read.ts`, `august.json` (frozen weights). Input: `anticheat-ideas/read.ts` with ROWS_OUT. That file and `deep.ts` are the ideas lane's, changed here.
9. No player's data is on the branch. Checks run: the typecheck of packages/sim. No unit tests or e2e cover these scripts.
10. Next, if anyone goes on: new kinds of evidence rather than new sums of these five, and far more honest people.

## Verdicts: unseen people, August's weights, nothing fitted
**`added`.** Rule: more of the five faint kinds than refit from the 5th, with the range above 0, at 10 or 20 games.
| | July 5 games | July 10 | July 20 | October 10 | October 20 |
|---|---|---|---|---|---|
| Honest people / engine users put on | 274 / 218 | 267 / 188 | 98 / 32 | 70 / 70 | 59 / 17 |
| **Added, gain (95% range), points** | 1 (-7 to 14) | 5 (-15 to 10) | -2 (-15 to 6) | -9 (-14 to 0) | 11 (-17 to 15) |
| Averaged odds | 6 (-9 to 13) | 2 (-23 to 9) | -7 (-20 to 7) | -24 (-28 to 3) | 9 (-24 to 13) |
| Fitted weights | 3 (-7 to 12) | 2 (-18 to 7) | -3 (-14 to 7) | -10 (-15 to 2) | 9 (-22 to 13) |
| Honest over August's bar (set for 1 in 100), added | 5 | 6 | 3 | 0 | 1 |

July's 5 games compare with the best single reading there, and July's other columns with refit from the 5th.

**`two keys`** (`refit+move late`, counted only where the refit from the 5th also stands out). Rule: the same gain, and with 2 and with 4 prepared moves at most three times as many honest people over as with none. Failed.
| October | 10 games | 20 games |
|---|---|---|
| Gain | -3 (-8 to 6) | 6 (-1 to 15) |
| Honest over with none / 2 / 4 prepared | 1 / 8 / 8 of 70 | 1 / 7 / 7 of 59 |
| The same with a flat "which good move" table: gain | 3 (-1 to 19) | 15 (1 to 24) |
| ... honest over with none / 2 / 4 prepared | 1 / 6 / 6 of 70 | 1 / 11 / 11 of 59 |

With the flat table the gain at 20 games is above 0, on 17 people with engine users, and the prepared moves still fail it. I read October three times, with the same verdict. The first two readings lacked 39 of 1,554 sides, because the opening script skips players it already has and I had opened the batch while it ran. These are the full figures.

**Found after 10 games in October, %** (1 of 70 honest over in each column, so one person sets each bar):
| | Levels | refit+move late | refit, 5th on | hard, 5th on | level and share | runs | Added | Averaged | Weighted | Two keys |
|---|---|---|---|---|---|---|---|---|---|---|
| 40% of moves | 66 | 95 | 93 | 74 | 90 | 58 | 86 | 77 | 85 | 93 |
| 30% | 34 | 94 | 90 | 70 | 88 | 32 | 81 | 61 | 80 | 89 |
| 20% | 19 | 66 | 71 | 46 | 64 | 13 | 54 | 36 | 54 | 64 |
| Spikes, 4 games in 5 | 24 | 73 | 71 | 51 | 61 | 39 | 61 | 48 | 61 | 66 |
| Spikes, half the games | 14 | 46 | 43 | 32 | 43 | 19 | 39 | 27 | 37 | 39 |
| Actor: own mistakes kept | 69 | 90 | 87 | 59 | 89 | 53 | 77 | 71 | 81 | 87 |
| **Faint kinds, average** | 31 | 75 | 73 | 55 | 69 | 32 | 64 | 50 | 63 | 70 |
| Honest over with 2 prepared, of 70 | 12 | 48 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 8 |

July's faint average after 10 games, 3 of 267 honest over in each column: levels 28, refit+move late 58, refit from the 5th 50, hard 43, level and share 48, runs 47, added 55, averaged 53, weighted 52. At 20 games (1 of 98 over, engine users on 32): refit from the 5th 72, level and share 78, added 70.

## August: 340 real honest people, simulated engine users on their positions
Clean by Lichess's marks; they had already been used to judge `refit+move`, and here they chose the sum. Every column has its own bar, set so that 3 of 340 honest people are over (3 of 334 at 10 games, 1 of 106 at 20).
"From the 5th" means the reading skips each game's first 4 judged moves.

| Found, % | Games | Today's levels | refit+move late | refit, from the 5th | hard moves, from the 5th | level and share, from the 5th | runs, from the 5th | Added | Averaged odds | Fitted weights |
|---|---|---|---|---|---|---|---|---|---|---|
| 40% of moves | 5 / 10 / 20 | 25 / 49 / 84 | 56 / 84 / 99 | 51 / 82 / 96 | 32 / 69 / 79 | 51 / 77 / 94 | 33 / 55 / 85 | 51 / 83 / 95 | 52 / 81 / 96 | 47 / 80 / 95 |
| 30% | 5 / 10 / 20 | 12 / 25 / 57 | 32 / 66 / 93 | 32 / 64 / 84 | 21 / 54 / 58 | 31 / 57 / 76 | 18 / 37 / 57 | 31 / 66 / 80 | 33 / 63 / 88 | 28 / 61 / 82 |
| 20% | 5 / 10 / 20 | 7 / 12 / 29 | 15 / 32 / 71 | 16 / 40 / 61 | 10 / 35 / 33 | 16 / 35 / 50 | 9 / 16 / 32 | 17 / 42 / 53 | 16 / 40 / 68 | 15 / 37 / 57 |
| Spikes of 2 to 8, 4 games in 5 | 5 / 10 / 20 | 8 / 19 / 50 | 25 / 50 / 83 | 24 / 48 / 67 | 16 / 44 / 45 | 24 / 40 / 52 | 22 / 38 / 66 | 26 / 58 / 68 | 28 / 54 / 79 | 24 / 51 / 74 |
| Spikes, half the games | 5 / 10 / 20 | 5 / 8 / 25 | 12 / 20 / 45 | 12 / 24 / 35 | 9 / 23 / 21 | 13 / 19 / 25 | 13 / 21 / 34 | 15 / 32 / 35 | 17 / 30 / 52 | 13 / 28 / 41 |
| Actor: the engine's best, own mistakes kept | 5 / 10 / 20 | 26 / 50 / 79 | 53 / 77 / 95 | 49 / 78 / 86 | 20 / 49 / 61 | 48 / 74 / 85 | 32 / 51 / 75 | 45 / 77 / 83 | 49 / 76 / 91 | 46 / 74 / 84 |
| **The five faint kinds, average** | 5 / 10 / 20 | 11 / 23 / 49 | 28 / 50 / 78 | 27 / 52 / 69 | 18 / 45 / 47 | 27 / 46 / 59 | 19 / 33 / 55 | 28 / 56 / 66 | 29 / 54 / 77 | 25 / 51 / 70 |
| Honest over with 2 prepared moves in every game | 5 / 10 / 20 | 20 / 46 / 43 | 65 / 117 / 69 | 3 / 3 / 1 | 3 / 3 / 1 | 3 / 3 / 1 | 3 / 3 / 1 | 3 / 3 / 1 | 3 / 3 / 1 | 3 / 3 / 1 |
| ... with 6 | 5 / 10 / 20 | 252 / 321 / 105 | 316 / 331 / 106 | 200 / 311 / 104 | 119 / 264 / 91 | 197 / 290 / 103 | 172 / 275 / 104 | 208 / 316 / 104 | 217 / 315 / 106 | 194 / 308 / 105 |

The gain on the five faint kinds over the best single reading (95% range):
| Games | Added | Averaged odds | Fitted weights |
|---|---|---|---|
| 5 | 1 (-3 to 5) | 2 (-3 to 8) | -2 (-7 to 7) |
| 10 | 5 (-1 to 23) | 2 (-6 to 19) | 0 (-4 to 17) |
| 20 | -3 (-15 to 6) | 8 (-6 to 9) | 1 (-14 to 7) |
| 50, games drawn again; engine users on 22 people only | -5 (-16 to 27) | -8 (-14 to 15) | -9 (-17 to 19) |

## How far the readings overlap among honest people
Rank correlations at 10 games, 334 people. All read judged moves from the 5th on, except today's levels and the seconds.
- refit with "level and share" 0.97, with runs 0.76, with hard moves 0.75: nearly one reading seen four ways.
- with the 2nd or 3rd choice 0.15, with today's levels 0.05 (at 20 games 0.21).
- with recaptures' seconds 0.21 (0.18 at 5 games, 0.24 at 20): different moves, but not quite independent.

## What we learned
- **First try, dead:** weights fitted on every kind of engine user. Blatant ones set the weights; no gain, and 49 of 340 honest people over with 2 prepared moves a game.
- **Adding as if independent overstates:** 10 of 334 honest people over 20 to 1 after 10 games, against 2 for averaged odds.
- **Six prepared moves in every game beat every reading here.** How often real people do that is J4's question.
- **Recaptures' seconds add nothing on part-time users** who ask for help now and then. They see only a relay by hand on most moves (every move: 61, 87 and 92% after 5, 10 and 20 games), and that rests on an assumed 4 s.
- **A habit isn't evidence that grows with games** (J4, 12,374 people): the same slow people are over again and again. Keep the seconds out of any sum until capped.
- **"Two keys", dead:** in August it found 60% of the faint kinds at 10 games against 52% (range -15 to 16), with 36 of 334 honest people over with 2 prepared moves. October agrees (above).
- **The deep check adds little:** on 60 honest sides and 59 with engine moves, it goes with the devices' check at 0.77 among honest people. Part-engine sides read above honest ones 84% of the time by devices, 87% by the deep check, 87% by both. Only about 30 sides are part-engine, so 3 points is noise. It used a quarter of the nodes, about 25 s a side.

## How often honest people look prepared (J4's people, real games)
- The first 4, 6 and 8 judged moves are all near the best in 6.6%, 2.0% and 0.5% of games, about what chance gives (6.6, 1.9, 0.6). For players who know a lot of theory: 12.9%, 3.9% and 0.8%.
- Nobody does the first 6 in more than a quarter of their games. So 2 or 4 prepared moves in EVERY game is a worst case not seen there; with 6 theory players, a rare one can't be ruled out.
- 38 people of special kinds, read against August's bars: at 10 games 1 over on hard moves and nobody on anything else; at 20 games `added`, the fitted weights and the refit from the 5th have nobody over, averaged odds 1, "level and share" 3.
- J4's second count (reported by J4, not rerun here): 100 honest people of 12 kinds, 10 games, August's bars (set for 1 in 100). Nobody is over on the refit from the 5th or the 2nd or 3rd choice; levels, refit, hard, level and share, runs and averaged have 1 each, added 2, weighted 3, seconds 5 (3 of them slow with the mouse). 2 or 3 against 0 of 100 can still be chance.
- With 2, 4 and 6 prepared moves, `refit+move late` has 57, 92 and 98 of those 100 over; the refit from the 5th has 0, 0 and 80.
- Tactics specialists do the first 4 and first 6 near the best more often than expected (9.2% against 4.3, 3.6% against 0.8). Players of one opening hardly do (4.9% against 4.4, 1.1% against 0.7). None of the 100 does the first 6 in over a quarter of their games. J4 is judging 210 more.

## Limits
- Engine users are simulated, with one second engine. The ideas helper found that about half of refit's gain on 40% users goes when the engine's habits aren't known beforehand; refit, hard, level-and-share and runs all carry that number.
- 1 in 100 honest people over is far looser than any live bar. 340 people can't show 1 in 1,000.
- October is 70 people, of whom 12 were improving, and 20-game rows have engine users on only 32 people (July) and 17 (October).
- The deep check, the crowd's readings and helper B's quick moves aren't in the table: the deep check has too few sides, the crowd's are other people, and quick moves need a weaker person's real times. The actor lane's reading (actor.md) isn't a column either: it's on other people, leaves out 8 judged moves a game, and its 1 in 100 bar let 6 of about 110 new people over at 10 games, so its catches can't be set beside these at an equal honest rate. By its own account they're too high.
