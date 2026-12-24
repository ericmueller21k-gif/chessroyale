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

(The first version, #1756. Changed later that day, below.)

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

## Once he's winning (later on Dec 24)

**The cause.** Once he is well ahead, nearly all his moves score exactly 1 (26 of 29 in one of Alfil's games), so a draw by score picks one
at random and he wanders. Only the engine's own order still tells them apart. So `won`: when his best move is worth 99% or more he
draws from the engine's first three moves. Not at Maia 1000 or under, so Very easy and floors 1 to 13 are as they were.

With it a tighter draw does make him harder. The tuning pass, about 40 games a cell, the 1400 player / the 2000 player:

| Level | Draw: score |
| --- | --- |
| Easy | 9: 54 / 69, 13: 78 / 95, 18: 80 / 94 |
| Medium | 5.5: 28 / 40, 8: 33 / 55, 11: 62 / 78 |
| Hard | 3: 10 / 14, 5: 14 / 26, 7: 32 / 53 |
| Very hard | 1.5: 5 / 18, 3: 8 / 14, 4.5: 18 / 22 |

Then two full runs on new seeds, 98 games a cell. In the first, Very hard was no harder than Hard. The table took each level's draw from the run that
fits better (bold), so its four cells weren't all played in one run.

| | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: |
| First run: draws 9.5, 7, 5, 3.5 | **61 / 82** | **40 / 59** | 18 / 24 | 21 / 20 |
| Second run: draws 9, 6.5, 5.5, 3 | 56 / 65 | 31 / 37 | **21 / 29** | **15 / 18** |

Against Maia, good to about 5 points a cell:

| | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1400 player, with Maia | 99% | 46% | 28% | 12% | 9% |
| 1400 player, #1756 | 100% | 60% | 33% | 22% | 3% (Stockfish) |
| **1400 player, now** | 98% | 61% | 40% | 21% | 15% |
| 2000 player, with Maia | 99% | 79% | 53% | 40% | 27% |
| 2000 player, #1756 | 100% | 72% | 47% | 28% | 7% (Stockfish) |
| **2000 player, now** | 99% | 82% | 59% | 29% | 18% |

Every level is harder than the one below it for both players. More than 10 points from Maia: Easy and Medium for the 1400 player (15 and 12
easier) and Hard for the 2000 player (11 harder).

### The tower, 1400 player

Both runs together, 84 games a floor (42 on floors 13, 14 and 30). Their draws differ from the table's by half a point at most.

| Floor | Bosses | Maia | #1756 | Now |
| --- | ---: | ---: | ---: | ---: |
| 13 | 1 | 61% | 71% | 73% |
| 14 | 2 | 67% | 95% | 95% |
| 17 | 1 | 50% | 61% | 49% |
| 18 | 2 | 64% | 65% | 57% |
| 20 | the Stranger | 50% | 92% | 67% |
| 21 | 1 | 48% | 45% | 36% |
| 29 | 1 | 43% | 39% | 26% |
| 30 | the Stranger | 19% | 10% (Stockfish) | 14% (Stockfish) |
| 37 | 1 | 25% | 35% | 27% |
| 49 | 1 | 31% | 32% | 29% |

**The Stranger** without his own limit: floor 30 gave 54% on the stand-in, much further from Maia's 19% than Stockfish is, so he keeps it. In
Boss Battle at Medium, Hard and Very hard the player scored 0% against him with the limit or without it, and 0 to 5% with Maia (9 to 14 games a cell).

**Boss by boss** (Easy, Medium and Hard, both players, 42 games a boss on each side, good to about 10 points). Alfil is fixed: 40%, against
51% with Maia and 82% before. The furthest off now: Folio 69% (Maia 21%), Ginger 67% (30%) and the tiger 50% (26%), all easier; Wrangler
12% (57%), harder. Why wasn't looked into.

**Not covered:** when no device answers, the engine server plays that one move. It searches his moves in groups, so its first three in a won
position are any sound moves, not the best.

## Boss by boss (Dec 24)

Wrangler was much too hard without Maia, Folio, Ginger and the tiger much too easy. 840 logged games (`SIM_LOG=1`, five bosses, with and
without Maia) and Stockfish's score of every position in about 670 of them gave one cause with two halves: without Maia a decided game stayed decided.

- **Losing, he gave up.** At 1% or less every move scores about 0, so the draw picked any of them and he gave away the rest. Once the player
  had reached 97%, they went on to score 93% against Ginger, 86% against the tiger and 77% against Folio. With Maia: 51%, 44%, 62%.
- **Winning, he never slipped.** Wrangler's showdown puts him ahead by about move 8 on either brain. By move 20 the player was back at 36%
  with Maia and down to 15% without. Maia gives a lead back about as often as the stand-in does when it draws twice as loosely, and that held
  at Easy, Medium and Hard.

So `ahead` (80% or more: twice as loose) and `decided` (99% or more, or 1% or less: of the moves that tie, the engine's first three), which
replaces `won`. The draws went to 9, 6.5, 5 and 2 (from 9.5, 7, 5.5 and 3): with the old ones the 1400 player scored 57, 39, 23 and 25, so
Very hard was no harder than Hard.

The player's score, Easy, Medium and Hard together, both players. Every column pools its runs: Maia and "now" 126 games a boss, "before" 168
(two of its runs had draws half a point apart), good to about 4 points. "Now" is new seeds, played after the last change.

| Boss | With Maia | Before | Now |
| --- | ---: | ---: | ---: |
| Wrangler | 46 | 18 | 37 |
| Folio | 34 | 51 | 45 |
| Ginger | 32 | 58 | 48 |
| The tiger | 28 | 47 | 40 |
| Grex | 34 | 27 | 26 |

Ginger is still 16 easier than with Maia; the others are within 12.

Every boss, 98 games a cell, good to about 5 points:

| | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: |
| 1400 player, with Maia | 46% | 28% | 12% | 9% |
| **1400 player, now** | 59% | 35% | 20% | 11% |
| 2000 player, with Maia | 79% | 53% | 40% | 27% |
| **2000 player, now** | 67% | 42% | 33% | 21% |

The tower, the 1400 player, 42 games a floor (Maia, the section above, now): floor 14: 67, 95, 99. 17: 50, 49, 64. 18: 64, 57, 51.
20: 50, 67, 73. 21: 48, 36, 52. 29: 43, 26, 36. 37: 25, 27, 33. 49: 31, 29, 32. Very easy and
floors 1 to 12 draw exactly as before, and floor 13's draw goes from 9.93 to 9.85. Floor 14 deals two bosses, each meant for Maia 830, so
the rule doesn't reach it: it's as easy as it was.

Very easy, a 600 player, every boss, 84 games each: 76 won before and 77 now.
