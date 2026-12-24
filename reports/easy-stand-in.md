# The easy stand-in: a weak boss while Maia isn't there (Dec 23, 2026)

`npx tsx packages/sim/scripts/tower-sim.ts win <rating> <case> <games> <seed>`, `SIM_BRAIN=stockfish` for a device without Maia. The player is
Maia at the rating. Only a win counts: a draw, or 60 moves without a decision for the player, is a miss.

## Floor 1 and Very easy

| Case | Before, no Maia | The easy stand-in | Maia |
|---|---|---|---|
| Floor 1, 600 player | 0/20 | 16/20 (80%) | 16/20 (80%) |
| Floor 1, 800 player | 0/20 | 19/20 (95%) | 17/20 (85%) |

The stand-in's 40 games on floor 1 had Moo's Full Moon at Maia 1400, not the 1000 chosen since (Moo is one of its 14 bosses).

Very easy on the stand-in (played before the table was tightened near 1000; at 600 it is the same):

| Boss | 600 player | 800 player |
|---|---|---|
| Big Boy | 19/20 | 17/20 |
| Boingo | 19/20 | 20/20 |
| Ginger | 14/20 (6 stalemates) | 20/20 |

## The 1000 end

Floor 13 (Maia 980), a 1000 player, 10 games a boss: the first table was too weak near 1000 (26 of 30 against Maia's 9), so it was tightened.

| Boss | The stand-in | Maia |
|---|---|---|
| Big Boy | 0/10 | 3/10 |
| Ginger | 5/10 | 4/10 |
| Grex | 2/10 | 2/10 |
| Together | 7/30 (23%) | 9/30 (30%) |

(Changed on Dec 24, below.) Just above 1000 nothing changed: without Maia a boss there still plays Stockfish at his strength, near perfect play, so floor 14 (Maia
1030) on such a device is much harder than floor 13.

## Moo & Moon's Full Moon

Floor 1, the 600 player. At the engine's best (before): 13/22 with Maia, 2/12 with the stand-in.

| Full Moon at Maia | Won, Maia plays Moo | Won, the stand-in plays him |
|---|---|---|
| 1400 | 34/50 (68%) | 15/20 |
| 1200 | 10/20 (50%) | 16/20 |
| **1000 (chosen)** | 22/30 (73%) | 14/20 (70%) |

The three can't be told apart at these sizes, and none holds 8 of 10. So how strongly he plays under the Full Moon isn't what's left. A guess,
not tested: his beams, which stick one piece every third move and five at once at the Full Moon.

## A slow line

10 Mbit/s, a first visit, an emulated phone, Very easy, times from START. The loading step holds the battle until about 20 s.

| | Maia ready | Who plays the boss's moves |
|---|---|---|
| Before (or a guest) | 30.7 s | the stand-in his first, Maia from his second |
| Files fetched early, straight to START | 30.2 s | the same |
| Files fetched early, 8 s on the boss screen first | 22.9 s | Maia from his first |

The test browser keeps big files in memory only and fetched the model twice; a normal profile's second request was answered 304, so the
second copy was timed as saved. Not checked on iOS Safari.

## Taking pieces (added later on Dec 23)

The tables above were played before this change. Very easy, Dash and Chandy, the same command; "took" is the share of the turns he could
take a piece on which he did. The stand-in had 40 battles a cell, Maia 36 against the 800 player and 30 against the 600 one.

| | The stand-in before | Now (`captures` 2, 120 at 600) | Maia |
|---|---|---|---|
| Took, 800 player | 13% | 21% | 22% |
| Took, 600 player | 19% | 24% | 26% |
| Won, 800 player | 80/80 | 78/80 | 68/72 |
| Won, 600 player | 74/80 | 75/80 | 56/60 |
| Dash's Clock Slap came, 800 | 9/40 | 19/40 | 21/36 |
| Dash's Clock Slap came, 600 | 21/40 | 24/40 | 20/30 |
| Chandy's lock-on came, 800 | 21/40 | 22/40 | 27/36 |
| Chandy's lock-on came, 600 | 30/40 | 29/40 | 21/30 |

Captures at 2 with the draw left at 60 won the player only 145 of 160 (154 before), so the draw at 600 went to 120. Chandy's lock-on didn't
come more often, and against the 800 player it stays under Maia's.

The tower, Big Boy, Ginger and Grex, 20 battles each: floor 6 (an 800 player) 58/60 before and now; floor 13 (a 1000 player) 19/60 before, 23/60 now.

## Every level without Maia (Dec 24)

`tower-sim.ts levels` on GitHub's runners, then `scores`. The player's score: a win 1, a draw a half. All 14 bosses together, 98 games a
cell, so a cell is good to about 5 points (one standard error) and a difference between two cells to about 7.

| | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1400 player, with Maia | 99% | 46% | 28% | 12% | 9% |
| 1400 player, without Maia before | 100% | 11% | 10% | 4% | 3% |
| **1400 player, without Maia now** | 100% | 60% | 33% | 22% | 3% |
| 2000 player, with Maia | 99% | 79% | 53% | 40% | 27% |
| 2000 player, without Maia before | 100% | 12% | 10% | 10% | 7% |
| **2000 player, without Maia now** | 100% | 72% | 47% | 28% | 7% |

Very easy and Very hard play as they did before, so their numbers are the same runs. Every level is harder than the one below it for both
players. Three cells are more than 10 points from Maia: Easy for the 1400 player (14 easier), Hard for the 2000 player (12 harder) and Very
hard for the 2000 player (20 harder, unchanged).

**Medium was measured twice.** The final run had its draw at 5 and gave 25% and 41%, too close to Hard's 22% for the 1400 player. It went
to 5.5 and was played again on new seeds: the 33% and 47% above. The other levels and the tower below were played with 5 there, which
changes their draw by half a point at most.

### The draw's value, tried at each level

42 games a cell; the 1400 player / the 2000 player.

| Level | Draw: score |
| --- | --- |
| Easy | 7: 49 / 52, **9: 61 / 80** |
| Medium | 3: 21 / 31, 4.5: 33 / 40, 6: 42 / 58 |
| Hard | 1.5: 27 / 24, 2.5: 29 / 26, 3.5: 21 / 46 |
| Very hard | 1: 29 / 25, 2: 23 / 21 |

Under about 3 a tighter draw doesn't make the boss harder. Once he is winning, all his moves score about the same, so he wanders. That is
why Very hard stays on Stockfish: on the stand-in it would be as easy as Hard for the 1400 player.

### The tower, 1400 player

42 games a floor, the bosses as a climb deals them.

| Floor | Bosses | Maia | Without Maia before | Without Maia now |
| --- | ---: | ---: | ---: | ---: |
| 13 | 1 | 61% | 52% | 71% |
| 14 | 2 | 67% | 90% | 95% |
| 17 | 1 | 50% | 6% | 61% |
| 18 | 2 | 64% | 8% | 65% |
| 20 | the Stranger | 50% | 17% | 92% |
| 21 | 1 | 48% | 18% | 45% |
| 29 | 1 | 43% | 4% | 39% |
| 30 | the Stranger | 19% | 10% | 10%, as before (80% on the stand-in) |
| 37 | 1 | 25% | 2% | 35% |
| 49 | 1 | 31% | 8% | 32% |

The cliff was at floor 17, the first past Maia 1000, and it's gone. Floor 13 for a 1000 player: 61% without Maia now, 46% with her. No
floor with three bosses was played.

**The Stranger** is the odd one. His Soul Blade lends him two queens for a few turns. While he has them every move wins, so a draw by score
wastes them. He is on the stand-in up to 1400 (floor 20, much too easy) and on Stockfish above it (floors 30, 40 and 50). In Boss Battle, which has
no Soul Blade, a 1400 player scored 4%, 0% and 1% against him at Easy, Medium and Hard with Maia; 12% on the stand-in at Easy, and 1% and
0% on Stockfish at Medium and Hard.

**Boss by boss** (Easy, Medium and Hard, both players, 42 games a boss on each side, so a difference is good to about 10 points). The
furthest from Maia, without her now against with her: Alfil 82% and 51%, Ginger 54% and 30%, Folio 39% and 21%, all easier; Wrangler
25% and 57%, Grex 15% and 35%, harder. The tower's floors with one boss lean the same way for all five. Of the bosses who gain pieces,
Hollow (44% and 60%) and Grex don't show the Stranger's fault, and Santa isn't on the stand-in. Why Alfil is so easy wasn't looked into.
