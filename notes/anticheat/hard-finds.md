# Hard finds (J3, `claude/anticheat-hard-finds`)

**Handoff (Jan 1, 02:30Z, finished).**
1. Eric's question: does a steady 20% of engine moves show over many games? **Yes, in this test:** about 7 in 10 such users are over the 20-to-1 bar within 50 games, and 3 of 217 honest people are. Simulated users on real people's games.
2. **The frozen rule passed on people it never saw.** After 25 games 0 of 160 unmarked people are over, and **38 of 160 real accounts that Lichess has marked since** are.
3. **Over 100 games: 94% of simulated 20% users are found, and 5 of 217 honest people are ever over** (1 of them at 100 to 1). Looked at only once, at the end, none of the 217 is over.
4. The code is one pure, tested function, `goodMovesEvidence`, kept with the scripts that measured it (`packages/sim/scripts/anticheat-hard-finds/good-moves.ts`). No live code has it.
5. On games our own judge has read it finds much less at 25 games (12% of 20% users), and little the ideas lane's Readers don't. So it isn't built; its start at move 15 is.

## Written before any result on the fresh people (01:22Z)
The rule was chosen on the first 217 people at 25 games. It's now frozen and read once on people it never saw: about 160 unmarked and 160 that Lichess has marked since (any reason, not only engines), 25 games each.
- A find: a move within 1 point of the judge's best, from move 11 on; positions where anything goes, or a person plays one move 80% of the time, are left out.
- A person's chance: Maia's, corrected by a small formula fitted on the first 217 people and 2,000 single games.
- The reading: an engine on a share of all these moves against a person whose strength may differ from their level by 0.22 in log odds.
- The bar: evidence 3.0 (20 to 1). It fails if more than 4 of 160 unmarked people are over.

### The result (read 01:52Z)
| 25 games, bar 3.0 | 160 unmarked | 160 marked since |
|---|---|---|
| **The frozen rule, one look at the end** | **0** (95% range 0 to 2.3%) | **38** (24%; 17 to 31%) |
| The same, read after every game from the 10th | 3 (0.4 to 5.4%) | 42 |
| From move 15, one look (not frozen) | 2 | 36 |
| From move 15, after every game (not frozen) | 2 | 40 |

- Marked accounts are marked for any reason, and some cheat rarely or in other games, so 24% is not a catch rate for engine users. 25 of the 38 are past evidence 10, far over the bar.
- Lichess analyzes suspicious games itself, and those analyses may be in this data. The marked accounts' games here may be their most suspicious ones, so expect less over all their games.
- It is the same size of sample with the same rating mix, drawn the same way: people with 30 or more evaluated games in the month.
- Simulated users on these fresh people, from move 15, after every game: 20% users 46% by 25 games, 25% users 64%. On the first people it was 42% and 62%.

## Tried on games our own judge has read (the ideas helper, 02:10Z)
Fitted again on 160 people and read once on the others, 25 games, from move 15: 0 of 30 honest people over, **12% of 20% users and 28% of 30% users found**. Mostly the same look as the ideas lane's two Readers: either of them finds 44%, with mine added 45%. **So this reading isn't built.**
**Its start at move 15 is:** honest people with 6 prepared moves fell from 16 and 22 of 30 over to 1 and 1, and both Readers get it.
Its chances were right there too: said 2.9 / 7.4 / 12.4 / 19.9%, seen 2.2 / 6.2 / 13.5 / 19.9%.

**Why 12% there and 33 to 38% here, at 25 games with one look?** Likely the moves read. Mine reads 9.1 a game from move 15. Dropping moves at random on my people (the first 217, simulated users, bar 3.0):

| Moves read a game | 20% users | 30% users | Honest |
|---|---|---|---|
| 9.1 | 38% | 71% | 0% |
| 6.8 | 27% | 60% | 0% |
| 4.6 | 17% | 44% | 0.2% |
| 3.0 | 14% | 29% | 0.5% |

**The ideas helper's count fits that (02:20Z):** their games have 2.9 such moves a game (4.7 before my own skips). My people cut to 3.0 give 14% and 29%, theirs gave 12% and 28%. So what finds a steady 20% is **more late moves judged a game, or more games**, more than a better formula.
**Worth asking after the pause:** why does our check judge so few late moves: its cap on moves judged, the decided positions, or its other skips?

## Do honest people stay near their level?
217 real people of every rating. Hard: a person finds a good move there at most 1 time in 5. About 3.4 such positions a game at every rating.

| Games | Hard positions | Expected finds | Found, against expected: lowest 5% / middle / highest 5% / highest | Lasting difference | Luck |
|---|---|---|---|---|---|
| 10 | 34 | 3.2 | 0 / 0.96 / 2.17 / 3.58 | 0.25 | 0.56 |
| 25 | 82 | 7.9 | 0.38 / 0.95 / 1.74 / 2.28 | 0.21 | 0.35 |
| 50 | 165 | 15.7 | 0.61 / 1.03 / 1.63 / 1.88 | 0.17 | 0.24 |
| 100 | 336 | 32.3 | 0.74 / 1.05 / 1.42 / 1.89 | 0.14 | 0.17 |

They do. A 20% user's middle is about 2.1 times at any length, so by 50 games most users are past the highest honest person. At 100 games nine in ten 20% users are at 1.84 or more.

## How fast does a user leave that range?
**J3's own judge (a small search), simulated engine users.** Read after every game from the 10th, over the bar at any time. All judged moves from move 15 on, not only the hard ones: that finds more.

| Engine on | 25 games | 50 games | 100 games | Middle user found at | 100 games, bar 100 to 1 |
|---|---|---|---|---|---|
| 15% of moves | 24% | 46% | 78% | 53 games | 62% |
| 20% | 42% | 72% | 94% | 30 | 88% |
| 25% | 62% | 88% | 98% | 19 | 97% |
| 30% | 79% | 96% | 100% | 13 | 99% |
| 40% | 94% | 100% | 100% | 10 | 100% |
| 20%, where the gap to the 2nd move is largest | 26% | 48% | 72% | 56 | 55% |
| **Honest, ever over** | **0 of 217** | **3 of 217** | **5 of 217** (95% range 0.8 to 5.3%) | | **1 of 217** |

- An engine that agrees with ours a fifth less often: the 20% user falls from 72% to 55% at 50 games and from 94% to 87% at 100.
- A rating already 300 points too high because of the help: little lost (20% and 25% users at 25 games, one look: 33% to 28% and 59% to 47%; not tried at 100 games). People at every level find hard moves about equally often, once "hard" is set for their level.
- It works at every rating: with 100 games from move 11, looked at once, 92 to 100% of 20% users in each of six rating groups, and no honest person over.
- A user who asks only in the very hardest positions is found almost at once, but the test picks them by the reader's own chances: a best case.

## Prepared players: start at move 15
Memorized engine moves planted past move 10 in every game, 25 games, honest people over the bar:

| Read from | 2 a game | 4 a game | 20% users found | 25% users found |
|---|---|---|---|---|
| move 11 | 59 of 217 | 173 | 41% | 68% |
| move 13 | 4 | 90 | 39% | 63% |
| move 15 | 2 | 12 | 33% | 59% |
| move 17 | 1 | 3 | 26% | 48% |

Over 100 games it builds up even from move 15: honest people ever over are 7 of 217 with 2 prepared moves a game and **70 of 217 with 4**. Any reading over many games needs a check for prepared moves of its own.

## What to doubt
- **The 217 aren't a clean honest count.** The 1-point definition, the spread and the start at move 15 were settled after seeing them. The correction formula was always fitted on the other half of the people. The fresh people are the count to quote.
- They have 100 or more evaluated games in a month: people who study their games. Not typical.
- An unmarked person isn't proven honest.
- The users are simulated. Each engine move is a chance of agreeing with our judge, measured on 1,400 positions with another network (44 to 87% by how hard the position is).
- The judge here is small (20,000 nodes), ours isn't. The formula must be fitted again on games our own judge has read.

## How it was done
Lichess's open database, September 2025 (CC0), only games with Lichess's evaluations, names outside every earlier run and the ideas lane's list. Maia's chances alone are nearly right: where she says 2 to 5%, people find it 5% of the time; where she says 10 to 15%, 15%.
What our live check already stores of a move does almost as well as everything we tried (33% to 35%, 1 honest person over in place of 0): no new data needed.
**The allowance for a lasting difference: undecided.** With 3 honest people over in each case, from move 15, 20% users found without it and with it: 82% and 72% (first people, 50 games), 47% and 56% (fresh people, 25 games). Too few people to tell. It does keep the number closer to what it says: at 20 to 1, honest people ever over are 7 of 217 without it and 3 with it.
