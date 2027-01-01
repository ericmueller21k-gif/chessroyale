# The opening check: weaker players, and how much proof it gives

Jan 1, 2027. Real blitz and rapid games from Lichess's open database, November 2026, about 5.5 million of them; names never kept.
Positions: O1's shared 40, whose known moves come from October. Moves that are plain to anybody are left out. Tools: `packages/sim/scripts/opening-check-weaker`.

## The answer
1. **Popular openings separate levels, but slowly.** Weaker players find a known move more often than we hoped, because many known moves are also the natural ones.
2. **A player's own openings are much stronger proof, if the cheater never learned them.** A real 2200 almost never misses there. Public games can't tell us how much a cheater learns by copying, so that half is an assumption.
3. **Either check only works with a short time limit.** An engine's first choice is a known move 85% of the time (560 positions), about the same as a 2200's 83%. Somebody with time to copy passes like a 2200.
4. Use it as evidence added up over many games. One check never proves anything.

## Popular openings: how often the move is a known one
Each opening counts the same. "Nearly never" is people who go into that opening in under 3% of their games, the fairest match for being shown a position you didn't choose.

| Level | All | Nearly never play it | Often play it | 2 in a row | 3 in a row |
|---|---|---|---|---|---|
| 1000 | 51% | 40%* | 62%* | 30% | 17% |
| 1200 | 54% | 49%* | 71%* | 33% | 19% |
| 1400 | 58% | 54% | 71% | 37% | 23% |
| 1600 | 63% | 58% | 67% | 43% | 28% |
| 1800 | 68% | 62% | 74% | 49% | 35% |
| 2000 | 74% | 68% | 78% | 58% | 45% |
| 2200+ | 83% | 78% | 87% | 72% | 62% |

*Few openings had enough people (5 to 26 of the 40), so don't compare these closely.

## How many positions until 20 to 1
Simulated from the real rates, 3 judged moves a position, a miss corrected and the line going on, with the real spread between people of one level. The share who look at least 20 times more like their true level than like a 2200:

| True level | 3 positions | 6 | 12 | 20 | 40 | Half of them by about |
|---|---|---|---|---|---|---|
| 1400 | 23% | 42% | 62% | 74% | 88% | 9 positions |
| 1600 | 15% | 31% | 50% | 65% | 81% | 12 |
| 1800 | 6% | 16% | 33% | 50% | 66% | 20 |
| 2000 | 0% | 3% | 11% | 20% | 41% | more than 40 |
| a real 2200, by mistake | 0.3% | 0.8% | 0.6% | 0.5% | 0.3% | |

- The mistakes row is against a 1400; against the other levels it is 0 to 0.9%.
- At one check of 3 positions a game, a 1400 takes about 3 games and an 1800 about 7. In openings they nearly never play, about the same.
- **Test on real people who weren't used to set the numbers,** from their own moves in 6 of the openings (9 to 13 moves each): 0.6% of 1,444 people at 2200+ looked 20 to 1 like a 1400, and 20% of 293 real 1400s did. The simulation gives 23% for 9 moves (3 positions), so it is about right.
- **Studying helps a cheater a lot.** A 1400 who knows some of the 40 lines, right 95% of the time on those, is caught after 12 positions: none studied 60%, 10 lines 37%, 20 lines 13%, all 40 never. So the pool should be much bigger than 40, and never published.

## A player's own openings
Positions at half-moves 6 to 20 that the person had played right at least 3 times and mostly right. What they did the next time (one visit a person and position):

| Level | Neither their own move nor a known one | The same, reached by a new order of moves | Positions |
|---|---|---|---|
| 1000 | 5.1% | 4.1%* | 850 |
| 1200 | 3.7% | 7.1%* | 2,046 |
| 1400 | 3.5% | 7.0% | 3,268 |
| 1600 | 2.9% | 5.9% | 5,064 |
| 1800 | 2.2% | 3.6% | 6,644 |
| 2000 | 2.2% | 4.0% | 7,723 |
| 2200+ | **1.1%** | **2.2%** | 8,382 |

*Only 74 and 127 positions.

- **Honest people leaving their own line:** a 2200+ played a different known move 1.6% of the time. So any known move must count as right, not only the one they usually play. Then 1.1% are left.
- By times played right (2200+): 3 to 4 times 1.3%, 5 to 9 times 0.7%, 10 or more 0.4% (247 positions). Last seen 8 or more days ago: 1.1%, no worse.
- A new order of moves is the nearest thing to being shown the position cold. Only 894 positions at 2200+, and a real check may be harder still.
- Of 1,022 people at 2200+ with 3 such positions, 2.7% missed one, 0.1% (1 person) missed two, nobody missed three.
- **Suggested mark: two misses or more.** With the cold figure (2.2%), an honest 2200 does that in 0.1% of checks of 3 positions and 0.5% of 5. That treats misses as independent.
- **Somebody who copied those lines and learned nothing** would miss like a person seeing them for the first time. A 1400 then gets two misses in 44% of checks of 3 and 76% of 5; an 1800 in 32% and 63%.
- **Somebody who learned them by copying** looks honest: a real 1400 misses only 3.5% in lines they play themselves. If a 1400 learned half, it's 16% and 37%.
- People build these habits by choosing the moves. Whether copying teaches them is the open question, and only real tries can answer it.

## Time
Seconds on a known move in real games, the share done in time:

| | 3 s | 5 s | 8 s |
|---|---|---|---|
| 2200+, own opening, blitz | 98% | 99% | 99.8% |
| 2200+, own opening, rapid | 90% | 96% | 98% |
| 2200+, popular opening, blitz | 94% | 97% | 99% |
| 2200+, popular opening, rapid | 73% | 85% | 92% |

- In a real game they already know the position. Being shown one takes longer to read, and nobody has measured that.
- **Copying by hand, an estimate and not a measurement:** about 7 to 8 s before the first answer for a practiced person in the middle position of the 40, about 15 s for most people, and about 5 s for the two-move openings. Each later move costs about 4 s more (an older guess of ours). The bench should replace all of this.
- **My pick: 5 s a move,** positions at least 6 half-moves deep, and the slow but right answers kept as a weaker sign, not a miss. Rapid players would need the try-out first, since 15% of their known moves in popular openings take longer.
- **Show the name after the answer, not before.** It gives somebody copying the fastest way in, about 5 s whatever the depth. Every rate above comes from games where no name was shown before the move, so honest players don't need it. Showing it a second later would only cost a copier that second.

## What it can't catch
- A program that reads the screen by itself: it answers in time and looks like a 2200.
- A real 1900 or 2000 who uses an engine: they know most of this themselves.
- Anybody who studied the lines, or learned their own by repeating them.
- Someone whose past games hold too few repeated positions. For them only the popular set is left.

## How sure
- People in these games chose to go into the positions, which flatters every level. From 1400 up, the "nearly never" column is 4 to 6 points lower.
- Lichess ratings aren't ours. Levels here are Lichess blitz or rapid ratings.
- November was used for every test here. My table of known moves for a player's own openings comes from August.
- No real cheater is in any of these numbers.
