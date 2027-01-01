# Squads' own evidence (J7)

**Handoff (Jan 1, 02:20Z).** Branch `claude/anticheat-squads`. Nothing is live, and no live rule is changed.
1. **Fix first, in today's live score:** in Squads it counts flat positions (all 8 scored moves within 2 points) as good finds. On unseen real people 11 of 207 honest matches reached watch; 1 of 161 without those positions. An engine on every move: 95% at watch before, 93% after. It belongs in `skipReason`, a file of `claude/fair-reviews`, so I haven't made it.
2. **A Squads reading is built and tested:** `packages/anticheat/src/squads-read.ts`, in the surge's shape. It needs 18 small counts in each match's summary (`squads-tally.ts`).
3. **What it gains on real people:** with prepared openings it flags 15% of honest players where the match scores flag 71%. It finds about as many engine users as they do over 3 matches. The large gains in my simulation did not show at that length.
4. **Maia's prices find clearly more** (the engine on 30% of picks: 42% against 27%), but our host must price Squads picks first.
5. **Next:** the fix in 1, then the 18 counts once `claude/fair-reviews` and `claude/anticheat-full-file` are in, then Maia's prices.
6. The wiring was tried in a throwaway copy on top of `claude/anticheat-full-file`: 6 lines in two files and the exports; the 233 tests I ran there pass. The patch: `notes/tools/squads-wiring.patch`.

## What a Squads match stores today
| Stored per pick | Note |
|---|---|
| the position, the move, the judge's best and its first 8 moves | numbers from other parties' devices only |
| points lost, how far behind the next best move is, moves within 2 points | enough for the 18 counts |
| seconds to the **last** choice | the lobby also knows the first choice's, and drops it |
| left out of every score | a teammate's same pick made first, a Stockfish token's lines, a turn with blocks |

- One row a lobby: 23, 60 or 90 picks by the round they went out in (`modes.md`'s estimate), 49 on average, about 20 counted (simulated).
- **The picks are deleted after 3 days** for a player nobody flagged, 30 for a flagged one. The summary stays.
- Not stored: looks away (always 0), the clock, a rating beside the match, how many moves are within 1 and within 5 points.

## Which Readers fit
| Reader | On Squads today | What it lacks |
|---|---|---|
| Crowd, match scores | runs | the flat-position fix; a guard for prepared openings |
| Squads, every pick (new) | only the last 3 days' picks | the 18 counts in the summary |
| 1 v 1, every move; 2nd or 3rd choice | no | two small counts a pick (moves within 1 and within 5 points), a rating, and our host's Maia prices |
| The room record | no | a room: teammates see each other's picks |
| Plain answers (seconds) | no | the first choice's seconds, the clock, the speed |

## Real people
Lichess, March 2016 (CC0), ratings 1000 and up, clocks of about 3 to 30 minutes, up to 64 counted moves each; 20 counted moves stand for a match. Lichess games, not Squads: no teammates, whole games by one person. Engine users are the same people with the full network's first choice put in; the judge is the light one.
The flat-position rule was chosen on the first 75 players. **The table is the 52 players with 60 counted moves among the 87 scored afterwards.** Each bar flags 1 of the 52.

| % over the bar within 3 matches | Match scores | Counts, any level | Counts, rating known, guarded | Maia's prices, guarded |
|---|---|---|---|---|
| Engine on every pick | 98 | 100 | 98 | 100 |
| 50% | 51 | 56 | 56 | 76 |
| 40% | 35 | 42 | 46 | 62 |
| 30% | 21 | 24 | 27 | 42 |
| 20% | 13 | 12 | 17 | 24 |
| Only when their own pick is a mistake | 77 | 98 | 94 | 100 |
| A run of 6 in 20 | 25 | 17 | 29 | 40 |
| **Honest, first 4 moves of every game prepared** | **71** | 83 | **15** | 37 |
| Highest honest reading (3 is 20 to 1) | 1.2 | 4.9 | 0.7 | 0.0 |

"Guarded": the picks from move 15 on must say it too, by themselves. The one honest 4.9 falls to 0.6 with the guard.
- **How sure:** small. 0 of 52 past 3 only rules out more than about 6 in 100. A bar set by one person in 52 moves a lot, so differences under 15 points or so mean little. An unmarked player isn't proven honest.
- **The chances hold up:** on 8,681 moves of 162 people both models are mostly within 5 points of what was played. Under 1400 the counts expect too many good moves (one best move: 25% expected, 17% played), which errs toward the player.

## Simulated, 20 matches (Maia's players, which flatters Maia's prices)
% over the bar within 3 / 5 / 10 / 20 matches; each bar flags 5 of 1,000 of 2,400 honest people.

| Who | Match scores | Counts, rating known, guarded | Maia's prices, guarded |
|---|---|---|---|
| Every pick, 1500 | 77/95/100/100 | 98/98/100/100 | 100/100/100/100 |
| 50%, 1500 | 4/6/13/23 | 31/53/78/90 | 76/87/99/100 |
| 30%, 1500 | 1/1/1/2 | 4/9/14/33 | 27/40/65/83 |
| 20%, 1500 | 0/0/0/1 | 4/5/6/8 | 12/17/28/38 |
| A run of 6 a match | 1/1/2/2 | 6/8/11/15 | 21/24/41/52 |
| 2nd or 3rd choice | 0/0/0/0 | 0/0/0/0 | 21/25/39/49 |
| Honest 1700, 8 picks prepared a match | 10/16/27/42 | 0/1/1/1 | 1/1/1/1 |

- **Leaving out a teammate's pick is safe:** it drops 13% of picks and lowers what honest people read (bars 4.0 to 2.6, one run each way).
- Whether the counts pull ahead past 3 matches on real people is **not measured**: nobody there has more than 64 counted moves.

## Weak spots
1. The rating: a Squads rating comes from the squad's places. Without one the reading still runs, and finds fewer.
2. A strong user who plays the engine's 2nd or 3rd choice is invisible to the counts.
3. Someone told the moves by voice reads as an engine user themselves; who told them can't be seen.
4. In the full file the Squads reading and the match scores read the same matches and are averaged, so the weaker pulls the stronger down. J2's sum should decide.

## Files
`packages/sim/scripts/anticheat-squads/`: `sim.ts` (simulated), `real.ts` (choose and judge), `real-read.ts` (the table). The real moves stay out of the repo: the same month and script make them again.
