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

Just above 1000 nothing changed: without Maia a boss there still plays Stockfish at his strength, near perfect play, so floor 14 (Maia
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
