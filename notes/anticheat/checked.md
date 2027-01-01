# What holds and what doesn't (J8, `review/anticheat-numbers`, never for merging)

**Handoff (Jan 1, 01:25Z, being updated)**
1. `refit+move`: the gain is real but about half of what the page said. Quote the "engine unknown" row below.
2. The guard at 4: its "4 prepared" row isn't unseen, and 31% of its planted games use our own judge's best move.
3. Recaptures' seconds: no honest person flagged on 92 new people of another month. Its catch rests on a guess of 4 s by hand.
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
| Crowd record, 2014 beside 2015 | **2014 isn't unseen** | One setting (`REAL_SLOPE`) was fitted on it |
| Crowd, real people read more engine-like than simulated ones | **Open** | Could be old ratings meaning something else to Maia. Asked, and being measured on June 2026 |
| README: "0 of 100 real people pooled or watched by the record" | **Out of date** | `crowd.md` now has 1 on watch of 173, and 3.5% pooled on redrawn careers |
| Hard finds, after the game | **Wait for the fresh count** | "Near-best" and the spread were settled after seeing the first 217 people, so those can't give an honest rate. The lane froze its rule at 01:22Z, before any result on 160 fresh unmarked and 160 newly marked people |
| Hard finds: cheating on the "20% hardest" moves | **Best case** | The planted user picks hard moves by the reader's own measure. The lane is adding one who asks by the gap to the second move, and rows where the two measures differ |
| 1 v 1 trial (every move found in 1 to 4 games; 95 / 40 / 3%) | **Order only** | 30 games' positions, twice the judged moves of real games, and the planted engine is also the one the deep check is modeled on |
| Plain recaptures' seconds | **Honest side holds, catch is a guess** | See below |

## Recaptures' seconds, run again
The lane's shipped numbers, unchanged, on 92 new people from June 2026 (outside every earlier sample). Flagged at 20 to 1:
| Games | Honest, per 1,000 | By hand on every move, if it takes 1.5 / 2.5 / 4 s |
|---|---|---|
| 20 | 0.3 (nobody in most of their draws) | 1 / 11 / 34% |
| 30 | 0 | 4 / 20 / 62% |
| 50 | 0 | 9 / 37 / 91% |

- 0 of 92 still allows about 40 per 1,000.
- At 6 s, every move is found about as often as at 4 s, but a user on half the moves falls from 39% to 2%.
- On a quarter of the moves it finds 2% or less whatever the seconds.
- So the bench decides this one: with 2.5 s by hand the reading loses more than half its catch.

## In nearly every lane
- **The planted engine is always one network:** the full Stockfish, at different depths. Any reading fitted on its habits looks better than it will be.
- **Everybody's level is a Lichess rating.** Nobody has measured what happens if our 1500 is a Lichess 1800. The people lane prices each move at 400 points lower too, so reading honest people as if rated 400 lower costs no engine time.
- **A draw offer can hide a move.** The people lane found the fault in the game reader it uses; hard finds' move pattern looks the same to me (not tested).
- **Our own games have clocks, devices and prizes that Lichess doesn't.** Nothing here has seen one.
