# What holds and what doesn't (J8, `review/anticheat-numbers`, never for merging)

**Handoff (Jan 1, 01:25Z, being updated)**
1. `refit+move`: the gain is real but about half of what the page said. Quote the "engine unknown" row below.
2. The guard at 4: its "4 prepared" row isn't unseen, and 31% of its planted games use our own judge's best move.
3. Recaptures' seconds: on 478 new people of another month, honest people are flagged at 1.4 per 1,000 after 30 games (the lane said 2). Its catch rests on a guess of 4 s by hand.
4. Running on this box: 48 new people from June 2026, with two other engines' moves planted (one modern, one old; which ones goes to the director by message). They test 1, 2 and the crowd's late-game gap.
5. Asked, waiting for totals: the crowd lane (four questions), hard finds (five), the 1 v 1 lane (the guard's catch without our judge's moves).

## Claims
| Claim | Verdict | Why |
|---|---|---|
| 1 v 1 honest, real people: 3 of 5,125 reviewed, improvers 6 of 1,100 | **Holds** | Bars written down before the numbers were read, and not moved after. Ranges: 0.1 to 1.7 and 2.0 to 11.8 per 1,000. The May and July people come from the same eighth of names, so a few may be in both months (not counted). Lichess ratings and Lichess players, not ours |
| Lichess-marked accounts: 7% reviewed within 10 games, 16% of those whose results stood out | **Holds** | Same run. The only catch number here that isn't planted |
| `refit+move late`: 40% users 541 -> 793 per 1,000, 30% 253 -> 547, 20% 82 -> 272 (3 of 340 honest over) | **About half** | "Which good move" was fitted on the engine that was then planted. Not knowing the engine: 541 -> 657, 253 -> 393, 82 -> 151. Against someone who picks the most human-looking good move: no gain. The lane ran this itself |
| The same, its ranges | **Somewhat too narrow** | People were drawn again and bars set again, but the fits and the planting were held still |
| Guard at 4 judged moves: honest people with 4 prepared moves 400 -> 49 per 1,000 | **A direction** | Cut and bar were chosen with both halves in view. Range on its own 412 people: 30 to 74. The plain honest rows are safe: the guard can only take a review away |
| Guard, catch on held-out players (40% of moves 27%, spikes 30%) | **Somewhat high** | 31% of the planted games use our judge's own best move. Range with 202 players: about 6 points either way |
| 0 of 736 honest reviewed | **Holds** | Could be up to 5 per 1,000, as the page says |
| The lock and the way out: "no honest player locked", "about 9 games" | **Withdraw from the README** | 9 players at random. The lane says to use no number from before its July batch |
| Crowd record: 0 of 173 real people pooled | **Holds, says little** | Up to 21 per 1,000 (two-sided; the page's 17 is one-sided), over 7 matches |
| Crowd record: 1 of 6,000 simulated honest pooled, "under 0.9 per 1,000" | **Too narrow** | Same few hundred sides for everybody, and rooms and players are both Maia. Real people on redrawn careers: 3.5% |
| Crowd record, 2014 beside 2015 | **Neither is unseen now** | One setting (`REAL_SLOPE`) was fitted on 2014, and the room's later correction on both. 250 new people are sealed, with the pass marks written first |
| Crowd, real people play better than Maia at their rating, more so late in the game (2014, 2015) | **Level: agrees. Growth: not seen** | 46 new people of June 2026: fewer mistakes than Maia early and late, and no growth through the game, but the lane's numbers sit inside my ranges. So old ratings aren't shown to be the cause |
| Crowd model: 400 rating points add 0.27 / 0.34 / 0.42 (best / top three / sound, log-odds) | **Holds** | June 2026: 0.31 / 0.29 / 0.33, each range includes the model's number |
| README: "0 of 100 real people pooled or watched by the record" | **Out of date** | `crowd.md` now has 1 on watch of 173, and 3.5% pooled on redrawn careers |
| Hard finds, after the game | **Wait for the fresh count** | "Near-best" and the spread were settled after seeing the first 217 people, so those can't give an honest rate. The lane froze its rule at 01:22Z, before any result on 160 fresh unmarked and 160 newly marked people |
| Hard finds: cheating on the "20% hardest" moves | **Best case** | The planted user picks hard moves by the reader's own measure. The lane is adding one who asks by the gap to the second move, and rows where the two measures differ |
| 1 v 1 trial (every move found in 1 to 4 games; 95 / 40 / 3%) | **Order only** | 30 games' positions, twice the judged moves of real games, and the planted engine is also the one the deep check is modeled on |
| Plain recaptures' seconds | **Honest side holds, catch is a guess** | See below |

## `refit+move after`, on people nobody had read
**It holds, and it is bigger than I expected.** 45 people from Lichess, June 2026, rated 1000 to 2300, median 11 games, 5,181 counted moves (two the ideas lane had used were dropped). The lane's frozen numbers and bars (9 and 14; today 8 and 14), and the 1 v 1 lane's final guard for both. Engine users have an engine's moves planted in these games, 4 draws each. Found per 1,000 people, with the 95% range by person:
| Moves from | Share | Today | Full version | Version with no engine's habits (STORED, flat seat) |
|---|---|---|---|---|
| another modern engine (not the lane's) | every move | 956 | 978 | 956 |
| | 40% | 133 (78 to 200) | 428 (317 to 539) | 378 (272 to 489) |
| | 30% | 22 (0 to 50) | 144 (83 to 211) | 111 (56 to 172) |
| | 20% | 11 (0 to 28) | 39 (11 to 78) | 28 (6 to 56) |
| | spikes of 2 to 8 moves, 4 games in 5 | 17 (0 to 44) | 94 (56 to 139) | 83 (44 to 128) |
| the near-best move that looks most human | 40% | 572 (461 to 678) | 556 (450 to 656) | 672 (567 to 772) |
| | 30% | 150 | 183 | 289 (200 to 383) |
| our judge's best (too easy, for comparison) | 40% | 572 | 817 | 750 |
| an old engine | every move | 356 (222 to 511) | 689 (556 to 822) | 689 (556 to 822) |
| | 40% | 0 | 39 (11 to 72) | 22 (6 to 44) |

- **Build the habit-free version.** It keeps most of the gain (40% users: 161 to 339 more found per 1,000) and is the only one that beats today against the human-looking pick (61 to 150 more). The full version doesn't (-67 to +39).
- **An old engine's user is mostly missed:** on 40% of moves almost nobody is found. The engines helper (J5) sees the same on other people. About 6% of that engine's moves were outside the judge's scores and stayed the person's own, so these rows read a little low.
- **At 20% of moves** it finds 3 in 100 at most.
- **Honest: 0 of 45 for all three**, 0 of 11 at 2100 and up. That still allows 79 per 1,000, so the honest rate has to come from the lanes' larger counts.

### The guard at 4, its first test on fresh people
The final form (after 4 counted moves, hard moments apart, evidence 4) was chosen on July, so these are the first people it hadn't seen.
| Honest people with an engine's moves prepared in every game | Today, no guard | Today, guard | Habit-free, guard |
|---|---|---|---|
| first 4 counted moves | 289 | 0 of 45 | 1 of 45 |
| first 8 counted moves | 1,000 | 1,000 | 978 |

- **It does what it was built for.** At 4 prepared moves it takes the honest reviews away.
- **It fails the worst case every lane agreed to test:** 12 own moves prepared is about 8 counted ones. The 1 v 1 lane confirmed it on July (93% within 20 games). Its reason for keeping the cut is that real players hardly prepare past known theory, and 0 of 576 were reviewed. A cup with a prize is where that could stop being true, so a person should look at the first 12 moves before acting on any cup case.

### If our ratings mean something else than Lichess's
The same people, their first 6 games, with Maia asked again at another level:
| Honest people read | Over, today / new | Highest one-game evidence, today (bar 8) / new (bar 9) | 40% users found, today / new |
|---|---|---|---|
| as rated | 0 / 0 | 2.8 / 6.7 | 33 / 151 |
| 400 lower | 0 / 0 | 4.2 / 4.0 | 92 / 270 |
| 400 higher | 0 / 0 | 2.2 / 8.6 | 7 / 92 |

- Nobody honest goes over at any level.
- The new reading leaves honest people less room than today's, and least where a level is too high. On these people it comes from the "which good move" part (3.7 without it, 7.0 with it, at 400 higher): a stronger Maia is surer which good move to play, so a person who picks another one looks less human. It is probably one person's one game.
- **New accounts** are read at their rating plus 2 deviations, so they're the ones read too high. Nobody has tested that kind. I'd do it before the new reading ever counts.
- A rating 400 too high hides engine users: today's check finds 7 per 1,000 of the 40% users, not 33.

## Recaptures' seconds, run again
The lane's shipped numbers, unchanged, on 478 new people from June 2026 (outside every earlier sample). Flagged at a score of 3 (20 to 1):
| Games | Honest, per 1,000 (people over in most draws) | By hand on every move, if it takes 1.5 / 2.5 / 4 s | On half the moves |
|---|---|---|---|
| 10 | 0 (0 of 462) | 0 / 1 / 4% | 0 / 0 / 0% |
| 20 | 0.3 (0 of 478) | 2 / 16 / 39% | 1 / 2 / 6% |
| 30 | 1.4 (1 of 478) | 7 / 28 / 68% | 2 / 7 / 17% |
| 50 | 3.3 (1 of 478) | 17 / 44 / 92% | 6 / 20 / 39% |

- **The honest side holds:** the lane said 2 per 1,000 at 30 games, I get 1.4. One real person sits over the bar (1 of 478 allows 0.1 to 11.6 per 1,000), so this can prompt a look and must never decide anything alone. A first run on 92 of them found nobody, which shows how little 92 people can tell.
- **The catch is a guess:** nobody has measured how long a move takes by hand. At 2.5 s it finds less than half of what it finds at 4 s (30 games). On a quarter of the moves it finds 3% or less.

## In nearly every lane
- **The planted engine is always one network:** the full Stockfish, at different depths. Any reading fitted on its habits looks better than it will be.
- **Everybody's level is a Lichess rating.** Nobody has measured what happens if our 1500 is a Lichess 1800. The people lane prices each move at 400 points lower too, so reading honest people as if rated 400 lower costs no engine time.
- **A draw offer can hide a move.** The people lane found the fault in the game reader it uses; hard finds' move pattern looks the same to me (not tested).
- **Our own games have clocks, devices and prizes that Lichess doesn't.** Nothing here has seen one.
