# The exam (helper 3, claude/case-exam)
**What it is:** the test both case readers sit, beside today's rules, on the same players. Code: `packages/sim/scripts/case-exam`. Players' files are always sealed and never in the repository.

**The players.** Honest ones are real people (helper 2's, from Lichess's open database, a random number each). Engine users are engine moves planted in real people's games: results and ratings move with them, and everyone goes through the same preparation, so nothing in a file tells how a player was made. Two exams with different people:
| | First | Last |
|---|---|---|
| Honest players over 30 / 60 / 90 games | 1,000 / 330 / 170 | 2,000 / 670 / 330 |
| Engine users a kind | 100 | 200 |
| Who sits it | A, B, today's rules: one run each | A, B, the two combined, today's rules: one run each |

**Open kinds:** every move; runs of 2 to 8 moves in most games, and in some games; 40, 30, 20 and 10% of moves; every move in 1 game of 3, and of 10; hard moments; when their own move is a mistake; the 2nd or 3rd choice. **Kept back:** 3 kinds in the first exam, and 4 more and whole games played out in the last.

**Pass marks (last exam)**
1. Honest players flagged: at most 1 more than today's rules on the same people, and a 95% upper limit under 5 per 1,000 over 30 games, 12 over 60 and 15 over 90. New, improving, prepared and 2400+ players: at most 1 above today's each.
2. Catch at 30 games: at least 10 points above today's over the open kinds, half that gain on the kept-back ones, no kind clearly worse, and at least 25 points on each kind with runs. Reported per rating band. 10% of moves or fewer counts neither way.
3. Of the players called about 90%, 85 to 95% are engine users, at 1, 5 and 20% engine users.
4. About a second a player.

**What it can't show.** None of 2,000 flagged proves "at most 1.5 per 1,000", not today's 0.6. The percentages hold for this mix of kinds.

**Learned so far.** Simulated honest players can't set a bar: over 90 games today's 1 v 1 rules review about 300 in 1,000 Stockfish-like players at 1500, and 0 of 80 Maia ones. In the crowd's modes the live rule sends about 41 in 1,000 human-like players to review within 30 matches, mostly the strong ones.

**Runs:** none yet.

## Today's rules on the trial (Dec 31; simulated, not the exam)

**Ranked 1 v 1: reviewed per 1,000 after 30 / 60 / 90 games.** 40 simulated engine users a cell, so a figure can be off by about 150 either way. Their own moves are Maia's at their rating, on the 30 games of the fair-play bank. Made with `fairplay-duel-sim.ts` (seed 9301, games of mixed length).
| Engine used on | 1200 | 1500 | 1800 | 2100 | 2400 |
|---|---|---|---|---|---|
| Every move | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 |
| 40% of moves | 925 / 1000 / 1000 | 950 / 1000 / 1000 | 875 / 975 / 1000 | 750 / 925 / 925 | 0 / 0 / 0 |
| 30% of moves | 700 / 800 / 900 | 400 / 600 / 625 | 200 / 475 / 575 | 50 / 100 / 175 | 0 / 0 / 0 |
| 20% of moves | 0 / 50 / 75 | 25 / 75 / 75 | 25 / 25 / 25 | 0 / 0 / 0 | 0 / 0 / 0 |
| 10% of moves | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| One run of 4 to 8 moves a game | – | 0 / 0 / 25 | – | 0 / 25 / 25 | – |
| Every move, 1 game in 3 | – | 1000 / 1000 / 1000 | – | 1000 / 1000 / 1000 | – |
| Every move, 1 game in 10 | – | 700 / 900 / 950 | – | 775 / 950 / 975 | – |
| Hard moments | – | 1000 / 1000 / 1000 | – | 1000 / 1000 / 1000 | – |
| When their own move is a mistake | – | 1000 / 1000 / 1000 | – | 1000 / 1000 / 1000 | – |
| 2nd or 3rd choice | – | 650 / 750 / 800 | – | 425 / 475 / 550 | – |

–: not run. The run in the trial was 4 to 8 moves, once a game. The exam's is 2 to 8 moves, once or twice a game, so its numbers will differ.

**How to read it:** as an order of difficulty, not as real catch rates. The trial's games have about twice the judged moves of real ones, so real catch is lower. On real positions the scale run (reports/anticheat-real.md) caught 10% of the 30%-of-moves users within 10 games.

**Crowd modes: per 1,000 after 30 / 60 / 90 matches.** 100 simulated engine users a row and 3,000 human-like honest players (15 kinds, 200 each). Made with the crowd helper's `crowd-held-sim.ts` at 06cb17690, on the bank, seeds 941 to 944.
| | Sent to review | Pooled |
|---|---|---|
| Honest, human-like, mixed strengths | 41 / 84 / 126 | 0 / 0 / 0 |
| Every move | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 |
| 50% of moves, at 1500 | 640 / 890 / 970 | 40 / 50 / 50 |
| 40% of moves, at 1500 | 390 / 650 / 880 | 0 / 0 / 10 |
| 30% of moves, at 1500 | 190 / 330 / 490 | 0 / 0 / 0 |
| 20% of moves, at 1500 | 120 / 130 / 220 | 0 / 0 / 0 |
| Hard positions only | 1000 / 1000 / 1000 | 700 / 920 / 980 |
| When their own move is a mistake | 940 / 1000 / 1000 | 400 / 680 / 820 |
| 2nd or 3rd choice | 30 / 40 / 50 | 0 / 0 / 0 |

The honest row leaves out prepared players and people who always play the likeliest move. The rule flags them far more often: 498 per 1,000 to review and 233 pooled within 30 matches, over 1,800 such players.
