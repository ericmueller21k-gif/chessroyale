# Ideas from public games (claude/anticheat-ideas)

**Handoff (Jan 1, 01:55Z).** One idea goes ahead if it holds: `refit+move after` with the guard at 4, one-game bar 9, in the simpler version (stored fields, no engine's habits; `STORED=1 SEAT=flat`). The duel helper judges it once on July, the checker once on June, with the rule sent to both beforehand: no more random, improver or 2100+ people over than today; 2 and 4 prepared moves no more than today (one person's two draws allowed); 40% users found at least 1.5 times as often. If it fails either, nothing gets built. If it passes, it's built logged only, for the admin page, after the duel helper's PR: about 60 lines in `packages/anticheat`, 30 on the server, no change to the row, D1, the protocol or our program. Its numbers: `notes/anticheat/data/refit-numbers.json`. Two Readers for the full file are with J1. The 45 players near 2200 are still being judged for helper A. Eric's opening question is answered below: nothing to build.
Code: `packages/sim/scripts/anticheat-ideas/`. `data.ts` finds and judges games, `read.ts` compares ways of reading, `share.ts` a small steady share over many games, `opening.ts` and `openings.ts` the opening question, `reading.ts` the pure functions, `adding.ts` how moves add up, `deep.ts` the deep check, `speeds.ts` two speeds' ratings.
People: Lichess open database, August 2026 (CC0), marked players left out. **The 340** are 251 at random and 89 improvers that no idea was chosen on (5,290 games, median 12 each). Engine users are simulated: another engine's moves planted in real games.

## Jan 1
| Idea | Result, per 1,000 unless it says otherwise | State |
|---|---|---|
| Which good move was played, a person's chances refitted on real people, first 12 moves as today (`refit+move late`; the test was written down beforehand) | The 340, today's bars: honest over 1 → 1; 40% users 175 → 432; 30% 46 → 162; top 3 at random 341 → 750; 4 prepared moves 512 → 391. July, at a one-game bar of 8: one person too many with 2 prepared moves | **Dropped**: it failed the rule by one person |
| The same from the 5th judged move on, with the duel lane's guard (`refit+move after`), one-game bar 9 | The 340: honest over 1, as today; 40% users 174 → 479; 30% 46 → 185; 4 prepared 47 → 26. July (274 honest, engine moves on 50): 0 over; 40% 380 → 740; 30% 100 → 400 | Passed July, but about half the gain came from knowing the planted engine's habits, and it lost to today against the most human-looking good moves (638 → 604) |
| **The simpler version:** which good move worked out from the stored row, no engine's habits | The 340: same honest side; 40% 174 → 441; 30% 46 → 143; 20% 10 → 26; most human-looking good moves 638 → 691; 4 prepared 47 → 41 | **Goes ahead** if July and June hold. Chosen after seeing the 340 |
| 20% of moves over many games: hard moves only, against the player's own level | Honest people find hard moves 10.5 to 12.3% of the time at every rating, a 20% user 22%. At 25 games and 20 to 1: 0 of 62 honest over, 27% of random 20% users found, 97% of those who save it for hard moves | **Alive**, a Reader for the full file, logged only |
| The same, all judged moves together | At 25 games and 20 to 1: 0 of 62 honest over, 52% found | **Alive**, the second Reader |
| Both Readers from move 15 by the game's own count, in place of skipping each game's first 4 judged moves (J3's idea) | 25 games, 20 to 1, 30 honest people the fit never saw: 0 over, as before. Honest people who know 6 moves past theory: hard moves 16 → 1, all moves 22 → 1; 8 moves 23 → 8 and 29 → 9. 20% users found 18 → 14% and 40 → 28% | **Goes ahead** with J1. 8 moves deep still breaks it |
| J3's formula as a third look (`finds.ts`) | Same people: 20% users 12%; either Reader 44%, with it added 45%; 6 moves past theory: 1 of 30 over | **Not built**: the same look as the Readers. It reads 2.9 moves a game here against 9.1 in its own sample, which is the likeliest reason it finds less |
| The refit alone | Honest with 4 prepared moves: 512 → 794 at today's bars | Dead |
| Which good move, from the first move on | 4 prepared moves: 512 → 906 | Dead without the cut |
| Think time and clock in a person's chances | The same as the refit without them | Dead |
| A player's earlier games as their baseline | With 1 of 340 honest over, 40% users 187 → 81: it excuses steady engine users | Dead |
| Their easy moves as the baseline for hard ones, inside the live rule | No difference from the refit | Dead |
| Times that don't follow the position | Adds a little if engine users' times ignore the position (40% users 187 → 225 with 1 of 340 over), costs catch if they look natural | Not worth it alone |
| Rapid far above blitz | 7 people per 1,000 are 400 or more over (451 people, ratings only) | Weak: a prompt to look, never evidence |
| Deep check on the heaviest moves only | No closer to the full check | Dead |
| Deep check at a quarter of the nodes | Tells all-engine from honest games as well as the full check (48 games), 29 s in place of 112 | Needs several hundred honest games picked at random |

## Eric's question: an odd opening, then strong play
**No, not clearly enough to use.** An odd opening doesn't hide an engine either: we catch it as well after one. Nothing to build now; one reading is worth a second test on more people.

People: the 340 above, 5,290 games, 160 people to choose on and 180 to count on. Engine moves were another engine's best, planted in people's real games.

**1. Honest people open oddly all the time.**
| Odd means | Share of their games | People with 3 or more such games | Strength afterwards, against their own other games |
|---|---|---|---|
| Their own move left theory in the first 5 moves | 45% | 312 of 340 | the same (-0.1 points of near-best moves, -0.9 to 0.8) |
| The same, in the first 2 moves | 14% | 109 | the same (1.0, -0.3 to 2.3) |
| Their first 5 moves lost 10 points or more above their own usual | 28% | 262 | a little weaker (-1.1, -2.1 to -0.1) |

Theory here is master play, so 91% of these games are out of it before move 6. People under 1500 lose points early in 33% of games, 2000 and up in 22%. 66 of 340 did it 3 games in a row.

**2. An engine after an odd opening** passes the one-game bar as often as in the same people's other games: every move 30 to 33% against 27 to 29%; half the moves 1 to 3% either way; 20 to 30% of moves almost never in one game.

**3. Over today's reading, at 3 honest in 340** (2 of 180 here). Help in the odd games only, % of users found with help on 50 / 30 / 20% of moves:
| | Found | Gain, 95% range |
|---|---|---|
| Today | 16 / 4 / 3 | |
| Plus the odd games added up by themselves, past their first 4 judged moves | 33 / 10 / 4 | -5 to 33; -3 to 18; -7 to 7 |

It found fewer users whose help didn't follow the opening (17 → 7% at half the moves). At the bar set on the first half, 6 of 180 honest people were over, against 4 today. Without the 4-move cut it found more, but a pet odd line known just 2 moves deep put 49 of 127 honest people over.

**4. A pattern over games:** a player's odd games against their own others (3 of each needed: 49 people to count on). Found 71 / 33 / 12%, against 41 / 12 / 4% today on the same people, at 1 honest person over. But the ranges run from -12 to 73, -22 to 51 and -16 to 29, and 3 of 49 honest people passed the first half's bar. Knowing a pet odd line 6 moves deep put 9 of 49 over, 8 moves 25.

**Next, if wanted:** read number 4 once on the people helper's players, who have more games each, with the rule as it stands. No new judging beyond their first 5 moves (about 9 minutes for 340 people here).

**Not covered:** real engine users who do this (we have none to study), games past the first 24 a person, and other game modes.

## What we learned
- **Prepared openings are the honest case that breaks these readings.** The guard at 4 judged moves fixes 4 prepared moves. At 8, every reading fails, and at 6 both Readers flag half or more of the honest people.
- **More games don't help without end.** Honest people differ for good from their rating's average, by about a sixth of one game's noise on hard moves. At 1 honest person in 1,000, my projection never finds half of the random 20% users.
- Simulated users keep their honest rating. A real one climbs: with that allowed for, hard moves find 55% of 20% users at 25 games, not 67% (1 of 62 honest over).
- Gains at today's bars mean nothing by themselves: compare at an equal honest rate, on people the idea never saw.
- My 24 honest deep-check games were the ones the devices read highest out of 200, so they can't show how the two checks go together.
- **Plant an engine the reading never learned from.** Both my best numbers were flattered by one it had.
- Which good move was played follows from what the live check already stores. I first said it needed one more number a move; that was wrong.
- 0 of 62 honest people over still allows about 1 in 20 (95%). Showing under 1 in 100 takes about 300 people with 25 or more games and nobody over; under 1 in 1,000 takes about 3,000.

## Not covered
Players past Maia's range, players back after a break, one player at two speeds, improvers over 25 games (I have 2), and engine users who copy a person's choice of moves. **The joint count so far:** 143 honest people with 25 games (62 here, the people helper's first 81), nobody over 20 to 1 on either Reader as first written, highest 2.0. That still allows about 1 in 50 (95%). From move 15 it's been counted on the 62 alone: 0 over, highest 1.5. Showing under 1 in 100 takes about 300 people with 25 or more games and nobody over; under 1 in 1,000 takes about 3,000. J3, J4 and the people helper are counting theirs; my 45 near 2200 are being judged now.

## Papers
Abstracts read: [Chess Signatures of Play](https://arxiv.org/abs/2606.18544), [How Much Can a Few Engine Moves Help?](https://arxiv.org/abs/2601.05386), [Temporal Conditioning for Human Behavioral Cloning in Chess](https://arxiv.org/abs/2611.33106), [Learning Models of Individual Behavior in Chess](https://arxiv.org/abs/2008.10086), [Maia](https://arxiv.org/abs/2006.01855), [Maia-2](https://arxiv.org/abs/2409.20553), [Allie](https://arxiv.org/abs/2410.03893), [anytime-valid inference](https://arxiv.org/abs/2210.01948).
Seen only as search results: Regan's slides ([FIDE congress](https://cse.buffalo.edu/faculty/regan/Talks/FIDE84CongressTalkNoPauses.pdf), [2024](https://cse.buffalo.edu/~regan/Talks/NorthwesternMay2024np.pdf)), [think time over 12 million games](https://cocosci.princeton.edu/papers/RussekThinking2025.pdf).

**June passes (02:26Z):** 45 people nobody had read, middle 11 games, bars 9 and 14, with the duel lane's final guard. Honest over: 0 of 45, as today (0 of 11 at 2100 and up). 40% users of another modern engine 133 → 378 per 1,000 (2.8 times; the rule asks 1.5), 30% 22 → 111, the most human-looking moves at 40% 572 → 672 (the gain's range is 61 to 150). 4 prepared moves: 1 person over against 0 today, which uses up the one the rule allows. Not tested in June: improvers, and 2 prepared moves at this length; July has both. Before it counts for anything: new accounts read too high.

**Changed (01:40Z):** about half the gain came from knowing the planted engine's habits. A simpler version that uses only stored fields (40% users 174 → 441 per 1,000, 30% 46 → 143, honest as today) gets one run each on July's and June's unseen people, rule fixed beforehand. If it fails either, nothing is built.

**Decided (director, Jan 1, 01:09Z):** only the pair goes ahead (`refit+move after` with the guard at 4), with a one-game bar of 9, logged first, full lane (the price row gains one number a move). `refit+move late` alone failed its own written rule on July and is dropped.

## Last lines before the pause (Jan 1, 02:36Z)
- **The joint count, in place of the 143:** 181 honest people with about 25 games (62 of the ideas lane's, 81 of the people helper's, 38 of J4's), nobody over 20 to 1 on either Reader as first written. That still allows about 1 in 60. J4's 62 more people at 12 games are under too, counted apart. From move 15 it's the ideas lane's 62 alone.
- The one honest person who went over (hard moves, 3.1) was read on purpose at the rating of their weaker speed, 400 or more too low. A rating from the wrong speed is a real risk for the hard-moves Reader, and our 1 v 1 has one rating for every clock.
- Next, after step 3: J4's rule on unseen people: the new readings count only while the every-move Reader is above 0. On 34 simulated careers it lost nobody. Not chosen, not built.

## July passes too (Jan 1, 02:38Z)
The simpler version (cut after the first 4 judged moves, bars 9 and 14) met the rule written beforehand on both June and July. **Decided: built after the duel lane's PR, logged for the admin page only**, on the guard's final form (`duelLaterAgrees`), with July's honest and prepared rows run again first. New accounts read too high is fixed before it counts for anything.
- Honest over: 0 in all three groups of July's 274 clean players. Highest: one game 6.9 (bar 9), a run 10.8 (bar 14).
- Per 1,000, today to simpler: 40% of moves 214 to 460, 30% 47 to 167, 20% 5 to 12, spikes in 4 games of 5 19 to 75, every move when behind 28 to 131.
- July planted an engine the fit knew; June's 133 to 378 is the fairer figure. Accounts Lichess marked stand out no better (7 of 104 against 8).
- It still misses nearly all 20% users and still flags people who know 8 moves past theory, as today does.
