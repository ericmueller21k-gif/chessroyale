# Ideas from public games (claude/anticheat-ideas)

**Handoff (Jan 1, 01:10Z).** One idea goes ahead: `refit+move after` with the guard at 4. Waiting for the duel helper's second July run (planted moves on everybody, `BAR_ONE=9`). Then I build it, logged only. Two Readers for the full file are written and with J1. Their honest rate waits for the people helper's, J3's and J4's counts. The 45 players near 2200 are being judged on my machine for helper A (about 25 games each by 02:57Z).
Code: `packages/sim/scripts/anticheat-ideas/`. `data.ts` finds and judges games, `read.ts` compares ways of reading, `share.ts` a small steady share over many games, `reading.ts` the pure functions, `deep.ts` the deep check, `speeds.ts` two speeds' ratings.
People: Lichess open database, August 2026 (CC0), marked players left out. **The 340** are 251 at random and 89 improvers that no idea was chosen on (5,290 games, median 12 each). Engine users are simulated: another engine's moves planted in real games.

## Jan 1
| Idea | Result, per 1,000 unless it says otherwise | State |
|---|---|---|
| Which good move was played, a person's chances refitted on real people, first 12 moves as today (`refit+move late`; the test was written down beforehand) | The 340, today's bars: honest over 1 → 1; 40% users 175 → 432; 30% 46 → 162; top 3 at random 341 → 750; every move 968 → 971; 4 prepared moves 512 → 391 | **Alive.** July, 274 honest: 0 over, highest 7.8 against a bar of 8. By my own rule it fails there without the guard: 3 people over with 2 prepared moves, today 2. With the guard: 1 and 1 |
| The same from the 5th judged move on, with the duel lane's guard (`refit+move after`) | The 340: honest over 1; 40% 490; 30% 203; 4 prepared 32. Chosen after seeing these | **Goes ahead** if July holds. A one-game bar of 9 costs little: 40% users 490 → 479 |
| 20% of moves over many games: hard moves only, against the player's own level | Honest people find hard moves 10.5 to 12.3% of the time at every rating, a 20% user 22%. At 25 games and 20 to 1: 0 of 62 honest over, 27% of random 20% users found, 97% of those who save it for hard moves | **Alive**, a Reader for the full file, logged only |
| The same, all judged moves together | At 25 games and 20 to 1: 0 of 62 honest over, 52% found | **Alive**, the second Reader |
| The refit alone | Honest with 4 prepared moves: 512 → 794 at today's bars | Dead |
| Which good move, from the first move on | 4 prepared moves: 512 → 906 | Dead without the cut |
| Think time and clock in a person's chances | The same as the refit without them | Dead |
| A player's earlier games as their baseline | With 1 of 340 honest over, 40% users 187 → 81: it excuses steady engine users | Dead |
| Their easy moves as the baseline for hard ones, inside the live rule | No difference from the refit | Dead |
| Times that don't follow the position | Adds a little if engine users' times ignore the position (40% users 187 → 225 with 1 of 340 over), costs catch if they look natural | Not worth it alone |
| Rapid far above blitz | 7 people per 1,000 are 400 or more over (451 people, ratings only) | Weak: a prompt to look, never evidence |
| Deep check on the heaviest moves only | No closer to the full check | Dead |
| Deep check at a quarter of the nodes | Tells all-engine from honest games as well as the full check (48 games), 29 s in place of 112 | Needs several hundred honest games picked at random |

## What we learned
- **Prepared openings are the honest case that breaks these readings.** The guard at 4 judged moves fixes 4 prepared moves. At 8, every reading fails, and at 6 both Readers flag half or more of the honest people.
- **More games don't help without end.** Honest people differ for good from their rating's average, by about a sixth of one game's noise on hard moves. At 1 honest person in 1,000, my projection never finds half of the random 20% users.
- Simulated users keep their honest rating. A real one climbs: with that allowed for, hard moves find 55% of 20% users at 25 games, not 67% (1 of 62 honest over).
- Gains at today's bars mean nothing by themselves: compare at an equal honest rate, on people the idea never saw.
- My 24 honest deep-check games were the ones the devices read highest out of 200, so they can't show how the two checks go together.
- Which good move was played follows from what the live check already stores, so nothing new has to be kept.
- 0 of 62 honest people over still allows about 1 in 20 (95%). Showing under 1 in 100 takes about 300 people with 25 or more games and nobody over; under 1 in 1,000 takes about 3,000.

## Not covered
Players past Maia's range, players back after a break, one player at two speeds, improvers over 25 games (I have 2), and engine users who copy a person's choice of moves. 0 over among 62 people still allows about 1 in 20; among the July and August people together, about 1 in 600 were over, which can't confirm the live rate of 0.6 in 1,000.

## Papers
Abstracts read: [Chess Signatures of Play](https://arxiv.org/abs/2606.18544), [How Much Can a Few Engine Moves Help?](https://arxiv.org/abs/2601.05386), [Temporal Conditioning for Human Behavioral Cloning in Chess](https://arxiv.org/abs/2611.33106), [Learning Models of Individual Behavior in Chess](https://arxiv.org/abs/2008.10086), [Maia](https://arxiv.org/abs/2006.01855), [Maia-2](https://arxiv.org/abs/2409.20553), [Allie](https://arxiv.org/abs/2410.03893), [anytime-valid inference](https://arxiv.org/abs/2210.01948).
Seen only as search results: Regan's slides ([FIDE congress](https://cse.buffalo.edu/faculty/regan/Talks/FIDE84CongressTalkNoPauses.pdf), [2024](https://cse.buffalo.edu/~regan/Talks/NorthwesternMay2024np.pdf)), [think time over 12 million games](https://cocosci.princeton.edu/papers/RussekThinking2025.pdf).

**Changed (01:40Z):** about half the gain came from knowing the planted engine's habits. A simpler version that uses only stored fields (40% users 174 → 441 per 1,000, 30% 46 → 143, honest as today) gets one run each on July's and June's unseen people, rule fixed beforehand. If it fails either, nothing is built.

**Decided (director, Jan 1, 01:09Z):** only the pair goes ahead (`refit+move after` with the guard at 4), with a one-game bar of 9, logged first, full lane (the price row gains one number a move). `refit+move late` alone failed its own written rule on July and is dropped.
