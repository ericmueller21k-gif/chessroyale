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
