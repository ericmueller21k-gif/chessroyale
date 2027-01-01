# Squads' own evidence (J7)

**Handoff (Jan 1).** Branch `claude/anticheat-squads` at 08f08c643: the Squads reading, in the full file, and the review rule, **off and only logged**. Ready for its review. Data and command: `notes/patches/squads-review/`.
1. **The rule (`levels.squadsHold`) is off.** The director's limit was about 3 of 92 fewer caught on any engine row. With an engine on 20% of picks it's 13 to 9. Reviews open as before, and the log, the case page and the digest say which ones it would have held.
2. **It reads every pick now** (the director, 08:36Z), so an engine used only before move 15 isn't easier to hide: 76 of 76 on the judge's numbers.
3. The flat-position change is held (director, 05:19Z): code at commit e60571269, script `real-flat.ts`.
4. The watch bar just over 3: **not taken, director, Jan 1.** It takes about as many light engine users off watch as honest people, watch by itself does nothing a player feels (but for a held prize now and then), and the number reaches boss battles that weren't measured. The patch stays in `notes/patches/watch-just-over-3/`.

## Who Squads sends to review, and what the reading says (Jan 1)
The people lane's 100 (the 92 with 29 games: about 19 matches of 20 picks each). People ever there:
| Of 92 | Sent to review today, on the judge's numbers | The reading at 3 or more (20 to 1) | The same, rating known | A review only with the reading over 0 |
|---|---|---|---|---|
| **Honest** | **14** | **1** | 1 | 3 |
| Honest, 4 prepared moves every game | 21 | 2 | 3 | 11 |
| Engine on every pick | 92 | 92 | 92 | 92 |
| Half | 42 | 48 | 71 | 41 |
| 30% | 22 | 17 | 32 | 19 |
| 20% | 16 | 9 | 14 | 11 |
| A run of 6 a game | 27 | 7 | 19 | 18 |

**The rule as built** (the last column above is an older count: all their matches, the later picks only, and held when there was no reading). Every counted pick of all 92 now has the stand-in deep check. People with a review, today → with the rule:
| Of 92 | Judge's numbers alone | **As the server runs it** | After that match's deep check |
|---|---|---|---|
| Honest | 14→6 | **9→5** | 4→3 |
| Honest, 4 prepared moves every game | 21→18 | **15→13** | 11→10 |
| Engine on every pick | 92→92 | **92→92** | 92→92 |
| Half | 42→42 | **32→32** | 22→22 |
| 30% | 22→21 | **15→15** | 12→12 |
| **20%** | 16→13 | **13→9** | 6→5 |
| A run of 6 a game | 27→27 | **15→15** | 12→12 |
| Honest for 10 matches, then every pick | 72→69 | **75→74** | 75→74 |
| Honest for 10 matches, then half | 23→21 | **16→14** | 13→13 |
| An engine only before move 15 | 76→76 | **74→74** | 71→71 |
- "As the server runs it": earlier matches deep-checked, the newest not yet. A review once open waits for a person.
- At 20% the rule loses 4 of 13 while honest people go from 9 to 5: at so light a use the reading barely tells the two apart. Everywhere else it costs 2 people or fewer.
- **Why the averaged matches only:** older honest matches would shield somebody who starts cheating later (14 caught, against 21; counted with the later picks only).
- **Why every pick:** with the later picks only, the opening row was 76→49.
- The 284 hardest honest people, judge's numbers: honest 10→6, prepared 21→19, every pick 215→215, half 41→40, 30% 16→14, 20% 12→11, a run of 6 21→20, only before move 15 65→64. Their data stays off branches, so this line can't be rebuilt from one.

**My "14 of 92" was too simple.** It left out the deep check, and this group has more strong players than usual.
- As the server runs it (earlier matches deep-checked, the newest not yet), 9 of the 14 get a review opened, and a review once open waits for a person. After that match is deep-checked too, 4 are still over the bar. With the rule, 5 of the 9 would open.
- By rating: 7 of 16 people at 2200 and up get a review opened, and 2 of 76 below that. All 4 that stay are 2200 and up.
- 25 people drawn at random from the 100, deep-checked over 10 games: no honest person gets a review. So the 14 isn't hiding many others.
- The hardest honest people (284, 6 games, about 3 matches): 10 on the judge's numbers, 7 as the server runs it, 6 after. The rule would leave 5 of the 7 (4 of the 6 after). The reading has too little to go on that early: 1 of the 284 is past 3.
- **One honest person goes to the silent pool with no review:** rated 2391, by the sustained-strength rule (5 matches averaging 3,021; the bar is 3,000). Their matches are about 15 counted picks each, and the reading has them on the honest side (-1.7). Eric set that rule on Nov 11, so changing it is his call.
- **What "only if the reading doesn't lean honest" would cost the strength rule** (not built; the director asks Eric). People who reach it, today → with that condition, of 92 on the judge's numbers: honest 1→0, prepared 1→1, every pick 72→72, half 3→3, 30%, 20% and a run of 6 1→1 each, only before move 15 2→2, honest for 10 matches then half 2→2, and **honest for 10 matches then every pick 44→39**. On the 284, nobody is lost in any row (every pick 21→21). So it costs 5 of 44 who switch to an engine later, and if the review rule were on too, they'd stay at watch until their reading crosses 0. Counted with the full file's reading (the later picks must say it too), not every pick. It rests on one honest person, so how often it happens to honest people isn't known.

Limits: the deep check here is Stockfish 16 at 500,000 positions a move over the judge's top 8 and the pick, not our 17.1 at 2 million over every move. No times. Engine users are the same people with another engine's first choice put in. An unmarked player isn't proven honest. Script: `real-review.ts`.

## A watch bar just over 3 (Jan 1)
On people this lane never used, with the bar fixed before looking. % of matches on watch, today → just over 3; in brackets, % of people ever on watch.
| | 50 v 50: 100 drawn people, 978 matches | 50 v 50: 284 hardest honest, 1,663 matches | Squads: the 100, 634 matches | Squads: the 284, 946 matches |
|---|---|---|---|---|
| Honest | 6.1→4.9 (42→34) | 4.3→3.2 (22→17) | 13.2→10.7 (54→44) | 11.9→9.6 (30→24) |
| Honest, 4 prepared a game | 10.6→10.1 (70→68) | 10.4→9.5 (49→44) | 21.9→18.8 (79→71) | 24.2→21.6 (57→51) |
| Engine every pick | 54.3→54.1 (100→100) | 56.5→55.7 (99→99) | 81.2→80.3 (100→100) | 90.8→89.7 (99→99) |
| 50% | 18.9→17.9 (82→78) | 20.0→18.5 (73→69) | 35.8→31.1 (93→86) | 39.0→34.6 (73→68) |
| 30% | 12.3→10.8 (69→63) | 10.8→9.0 (51→43) | 23.0→19.7 (77→69) | 23.4→19.7 (53→45) |
| Run of 6 | 15.3→13.6 (84→78) | 14.8→13.3 (63→58) | 25.2→22.2 (84→76) | 29.4→24.9 (65→55) |
- **It holds in 50 v 50, at about half the size I first gave** (4.4 to 2% or less on 72 people). It removes a fifth to a quarter of honest matches from watch. The price is light engine users: about as many of them leave watch as honest people do.
- **Why it's still worth it:** a score of exactly 3 is nearly always the jump alone, and it's about as common in honest matches (1.1 to 1.2%) as with an engine on 30% of picks (1.5 to 1.8%). It says almost nothing.
- Over all 29 games (92 people, 2,611 matches in 50 v 50) the trade looks better: honest 4.9→3.9, 30% 10.0→9.5, half 18.2→17.7, every pick 53.1→53.0.
- **In Squads it's a plain trade,** not a gain: a fifth of honest matches leave watch, and 11 to 16% of the matches with an engine on half or 30% of picks leave too. Squads needs its own reading more than a new bar.
- **Who reaches a review barely changes** in any row (1 person in 100 at most).
- **Found on the way:** today's bars take 14 of 92 honest people to review in Squads, before the deep check (the section above has it with the deep check). In 50 v 50 it's 1 of 92.
- Limits: no deep check and no times; the room is played by Maia; an engine user is the same person with another engine's first choice put in. Games are 1 v 1 from Lichess: 10 a person for the 100, 6 for the 284.
- The number is shared: it also moves when Santa's and the Snowman's prizes are held, and boss battles weren't measured. 1 v 1 has its own bars.
- People: the people lane's part 1 and J4's honest-edge people (284 of 292 once games past Maia's range are out). Script: `real-watch.ts`.

## Flat positions, before and after (Jan 1)
Real people (Lichess, March 2016), the same picks scored both ways at today's bars; the engine's moves are planted; no deep check. 20 picks a match in Squads, 12 in 50 v 50, where 49 others are played by Maia. % of matches on watch, in brackets % of people at review within those 3 to 5 matches.

| | Squads, 96 people, 288 matches | 50 v 50, 134 people, 614 matches |
|---|---|---|
| Honest | 6.6 to 2.4 (1.0 to 0) | 5.4 to 1.7 (0.7 to 0) |
| **Honest, first 4 moves of every game prepared** | 44 to 33 (15 to 6) | 38 to 33 (21 to 15) |
| Engine on every pick | 93 to 88 (95 to 88) | 75 to 64 (87 to 70) |
| 50% | 35 to 24 (11 to 3) | 24 to 18 (4 to 1) |
| 30% | 19 to 10 (3 to 0) | 13 to 8 (1 to 0) |
| A run of 6 a match | 18 to 8 (3 to 0) | 14 to 8 (1 to 0) |

**At the same honest rate** (a bar for each way that flags 5% of the same honest matches), counted against left out, with the range over people drawn again:
- Squads, 96 people: half the picks 30 against 37 (-4 to +16 points), 30% 17 against 19 (-4 to +8). At 2%: 20 against 23 and 10 against 10. Nothing clear.
- Squads, only the 52 people the rule wasn't chosen on: half the picks 30 against 47 (-2 to +26). It leans its way, and still isn't clear.
- 50 v 50, 134 people: half the picks 24 against 31 (+3 to +12), 30% 13 against 18 (+2 to +8), and prepared people 38 against 45, which is worse. At 2% nothing clear.
- Many honest 50 v 50 matches sit at exactly 3.0: the "jump over their rating" part stops at 3, which is the watch bar. A bar a hair over 3 takes honest matches from 4.4% to 2% or less on 72 unseen people and keeps the engine on every pick at 72% (left out: 63%). Not proposed yet, only seen.

**Simulated, 5 matches** (`FAIRPLAY_FLAT=1 fairplay-sim.ts`, deep check included), pooled:
- 50 v 50: an engine on every move 98% to 95% (500 players); drawn Maia people 0 to 0 (8,000); people who always play Maia's likeliest move 0.4% to 0.7% (8,000, and the 30 games they share make that number jumpy).
- No crowd, as in Squads: 96% to 90% (1,000); drawn Maia people 0 to 1 of 4,000; likeliest move 0.5% to 1.0% (4,000).

**Why it happens:** with no crowd the score expects an honest person to find the best 41% of the time whatever the position. On 8,681 real moves they did 30% of the time where one move was near the best, 40% with 2 or 3, 52% with 4 or 5, 58% with 6 or 7, and 77% in flat positions.
**Tried, dead:** correcting that chance by the number of moves near the best, fitted on 75 players and read on the other 52: no better at the same honest rate (half the picks 31 against 30).

**What else moves:** about 13% of picks stop counting, so a Santa or Snowman win has fewer judged moves toward the 8 it needs, and a few more honest wins could wait for a person. Not measured.
**Limits:** the judged moves leave out only-moves and recaptures, which a real room sometimes misses; Lichess games, not ours; no deep check on real people.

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
| Crowd, match scores | runs | a guard for prepared openings |
| Squads, every pick (new) | yes, once this branch lands | the player's rating |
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
`packages/sim/scripts/anticheat-squads/`: `sim.ts` (simulated), `real.ts` (choose and judge), `real-read.ts` (the table), `real-flat.ts` (flat positions). The real moves stay out of the repo: the same month and script make them again.
