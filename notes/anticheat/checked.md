# What holds and what doesn't (J8, `review/anticheat-numbers`, never for merging)

**Handoff (Jan 1, 02:31Z)**
1. **`refit+move after`: build the version with no engine's habits (ideas 6d80188b3, `STORED=1 SEAT=flat`), logged only.** On 45 people nobody had read it finds 378 per 1,000 of the 40% users, today's check 133. Nobody honest went over.
2. **The guard at 4 (final form) works for 4 prepared moves** (289 per 1,000 down to 0 of 45) and fails at 8 (all of them). 8 is the worst case the lanes agreed on, and 6 already gets two thirds of honest people reviewed.
3. **Recaptures' seconds:** honest people flagged at 1.4 per 1,000 after 30 games, on 478 new people. Its catch rests on a guessed 4 s by hand.
4. **Old engines are mostly missed** unless every move comes from one. The engines helper (J5) finds the same.
5. **If our ratings mean 400 points less or more than Lichess's,** nobody honest goes over, but 400 too high hides most of today's catch.
6. **Crowd:** June 2026 people play like the lane's 2015 ones, as far as 46 people can tell. Its honest rate waits for its 250 sealed people.
7. **Waiting for others:** hard finds' count on 160 fresh people, the crowd's 250, J5's big run, and the 1 v 1 lane's third July run.
8. **Not tested by anyone I know of:** new accounts (read at rating plus 2 deviations, so too high), improvers on the habit-free version outside July and August, games with a prize.
9. **To run again:** `packages/sim/scripts/anticheat-check/` (`lanes.patch` first, then `final.sh`, `ranges.py`, `shift.ts`, `late.py`, `slope.py`). The games and names live only in this session's box. The frozen weights come from the ideas helper.
10. **Nothing is running.** Next: read J5's and hard finds' counts when they land, then test new accounts.

## Claims
| Claim | Verdict | Why |
|---|---|---|
| 1 v 1 honest, real people: 3 of 5,125 reviewed, improvers 6 of 1,100 | **Holds** | Bars written down before the numbers were read, and not moved after. Ranges: 0.1 to 1.7 and 2.0 to 11.8 per 1,000. The May and July people come from the same eighth of names, so a few may be in both months (not counted). Lichess ratings and Lichess players, not ours |
| Lichess-marked accounts: 7% reviewed within 10 games, 16% of those whose results stood out | **Holds** | Same run. The only catch number here that isn't planted |
| `refit+move late`: 40% users 541 -> 793 per 1,000, 30% 253 -> 547, 20% 82 -> 272 (3 of 340 honest over) | **About half** | "Which good move" was fitted on the engine that was then planted. Not knowing the engine: 541 -> 657, 253 -> 393, 82 -> 151. The lane ran this itself and dropped `late` |
| `refit+move after` with the guard, bars 9 and 14 | **Holds on new people** | See below. The habit-free version is the one to build |
| The `late` table's ranges | **Somewhat too narrow** | People were drawn again and bars set again, but the fits and the planting were held still |
| Guard at 4 judged moves: honest people with 4 prepared moves 400 -> 49 per 1,000 | **Holds on new people** | Cut and bar were chosen with both halves of July in view, so that number wasn't unseen. The final form on June's people: 289 -> 0 of 45 |
| The same guard against the agreed worst case, 12 own moves prepared (about 8 counted) | **Fails** | July 93% within 20 games, June 98 to 100% |
| The second July run: honest 0 of 215, 0 of 23, 0 of 85 | **Not a fresh test** | The same half the first run had read, and the bar of 9 came in between. 50 people (100 careers), and the planted engine was known to the fit |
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
| first 2 counted moves | 22 | 0 of 45 | 0 of 45 |
| first 6 counted moves | 822 | 667 | 733 |
| first 8 counted moves | 1,000 | 1,000 | 978 |

- **It does what it was built for.** At 4 prepared moves it takes the honest reviews away.
- **It fails the worst case every lane agreed to test:** 12 own moves prepared is about 8 counted ones. The 1 v 1 lane confirmed it on July (93% within 20 games). Its reason for keeping the cut is that real players hardly prepare past known theory, and 0 of 576 were reviewed. A cup with a prize is where that could stop being true, so a person should look at the first 12 moves before acting on any cup case.

### If our ratings mean something else than Lichess's
The same people and games, with Maia asked again at another level. "New" is the habit-free version:
| Honest people read | Games | Over, today / new | Highest one-game evidence, today (bar 8) / new (bar 9) | 40% users found, today / new |
|---|---|---|---|---|
| as rated | 11 | 0 / 0 of 45 | 3.5 / 5.7 | 133 / 378 |
| 400 lower | 11 | 0 / 0 of 45 | 4.3 / 4.5 | 322 / 578 |
| 400 higher | 6 | 0 / 0 of 38 | 2.2 / 7.2 | 7 / 59 (as rated at 6 games: 33 / 125) |

- Nobody honest goes over at any level.
- The new reading leaves honest people less room than today's, and least where a level is too high. On these people it comes from the "which good move" part (3.7 without it, 7.0 with it, at 400 higher): a stronger Maia is surer which good move to play, so a person who picks another one looks less human. It is probably one person's one game.
- **New accounts** are read at their rating plus 2 deviations, so they're the ones read too high. Nobody has tested that kind. I'd do it before the new reading ever counts.
- A rating 400 too high hides engine users: at 6 games today's check finds 7 per 1,000 of the 40% users, not 33.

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
- **The planted engine is usually one network:** the full Stockfish, at different depths. Any reading fitted on its habits looks better than it will be. J5's page and this one are the exceptions: read those numbers first.
- **Everybody's level is a Lichess rating.** This page reads 1 v 1 people 400 lower and 400 higher. The crowd's record and hard finds haven't been tried that way.
- **A draw offer can hide a move.** The people lane found the fault in the game reader it uses; hard finds' pattern has it too (tested): its judge cuts such a game at that move and never reads it wrongly, and the lane is counting how many games that touches.
- **Our own games have clocks, devices and prizes that Lichess doesn't.** Nothing here has seen one.
