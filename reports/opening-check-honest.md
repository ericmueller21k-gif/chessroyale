# The opening check: the honest side
**Handoff, Jan 1, 02:00Z.** Done: everything in the brief but the cold board. Branch `claude/opening-check-honest`. The 40 shared positions: `packages/sim/data/opening-check/positions.json`.
Tools: `packages/sim/scripts/opening-check`. **Next step:** get the try-out's pass rates and seconds for a board that appears cold, put them in `weigh.py` as the weights, and run it again. The weaker players are O2's page.
Real rated blitz and rapid games, Lichess's open database, November 1 to 15, 2026: **1,161,821 games with a player rated 2200 or higher, 44,434 such players.** Ratings are Lichess's. Names were never kept.
A move is **known** if at least 10% of 2200+ players chose it in that position in October. Checks, recaptures and moves nearly everybody plays are left out everywhere but in the rows of 2, 3 and 4.
## The answer
1. **A player's own openings are the strong version.** When a position they had played right 3 or more times came up again, 2200+ players played a known move or one of their own earlier moves 98.4% of the time.
2. **Ask three own lines; one miss means nothing, two is the mark.** An honest 2200 reached it in 0.4% of tries.
3. **Use the other side's moves too, at their own lower weight.** Honest people get 89% of those right, so a miss there is weak evidence.
4. **Popular openings are a soft fallback.** An honest 2200 misses about one move in five in an opening they never play.
5. **All of this is from real games, where people walked into the position.** Nobody has measured a board that appears cold, and the mistake rate depends on it most (the table with careful weights). Log only until the try-out has.
## Own openings, from move 4 on
| Right there before | 2200+: right again | Moves, people | 2000 to 2199 |
|---|---|---|---|
| 3 or 4 times | 97.8% | 222,184, 11,735 | 96.6% |
| 5 to 9 | 98.8% | 155,565, 7,655 | 98.2% |
| 10 or more | 99.3% | 76,341, 3,198 | 99.0% |

- Reached by a new order of moves: 97.3%. Last seen over 3 days ago: 97.9%. Positions they had also got wrong before: 96.9%.
- Counting each position once, at its first return after three times right: 97.6%. The section on both sides uses this stricter figure.
- O2 counted separately, one visit a person and position: 98.3%, 99.0%, 99.6%. The two agree.

**Three own lines, one move each, all different:**
| | Tries | Missed none | One | Two | Three |
|---|---|---|---|---|---|
| 2200+ (4,766 people) | 12,206 | 92.2% | 7.4% | 0.39% | 0 |
| 2000 to 2199 | 20,395 | 88.5% | 10.9% | 0.64% | 0.02% |

Two misses came up in 25 of 6,074 tries on one half of the people and 23 of 6,132 on the other. I saw both halves together when I picked the mark, so this shows it's steady; it isn't a blind test. It's about twice what pure chance gives, because some people miss more than others.

**Are there enough lines to ask from?** Lines from move 4 on, right 3 or more times:
| Games played | One line or more | Three or more | Middle player |
|---|---|---|---|
| 50 | 88% | 42% | 2 |
| 100 | 99% | 93% | 6 |

After 25 games 47% have one line; after 75, 80% have three. So it takes about 100 games until nearly everybody can be asked only about their own. With 5 times right: 36% have a line after 50 games, 85% after 100. These people played that many games in two weeks; slower players may repeat less.
## The other side's moves
Positions they had faced at least 3 times but never had to move in themselves. 2200+: seen 3 or 4 times 87.8% (4,343 moves), 5 to 9 times 89.4% (2,077), 10 or more 92.1% (618, give or take 2). 2000 to 2199: 84.0%, 86.3%, 88.1%.
- **It's nearly everybody, not two groups.** The spread between people is about 5 points around 89% (somewhere from 0 to 7). Among 375 people with 4 or more such moves, 217 missed none, 115 one, 36 two, 7 more. If everybody were alike it would be 200, 130, 37, 8. **Misses go together a little.** People who missed an own move got 86.4% of the other side right, the rest 89.8%.

**Both sides weighed, three lines, two moves of each color.** Simulated from these rates and spreads. The cheater is somebody who never learned the line, at O2's rates for openings people nearly never play (1400: 54%, 1800: 62%); the spread among cheaters is my guess. Mark: 20 to 1.
| | Cheater caught, 1400 / 1800 | Honest 2200 wrongly past the mark | Honest 2200 cleared 20 to 1 |
|---|---|---|---|
| Own moves only (6) | 82% / 71% | 1.3% / 1.3% | 87% / never |
| Both sides (6 + 6) | 80% / 76% | 0.5% / 1.4% | 75% / 75% |

- On real 2200+ people, each drawn once: 6 own moves alone put 68 of 5,658 past the mark (1.2%); 6 own and 2 of the other side, 4 of 1,315 (0.3%). Few people have more than 3 such moves, so 6 + 6 rests on the simulation.
- **If the cold board is harder, the mistakes grow fast.** The same check, both sides, against a 1400:

| Honest people really get | Weights from real games (97.6 / 89) | Careful weights (95 / 80) |
|---|---|---|
| 97.6% own, 89% other | 0.5% wrong | 0.2% wrong |
| 95% and 80% | 2.8% | 1.2% |
| 90% and 75% | 8.6% | 4.0% |
| cheater caught | 80% | 70% |

**My pick: start with the careful weights,** and set the real ones from the try-out.
## Popular openings (the 40)
| 2200+ | The most played move | One of the top 2 | Top 3 | Any known move |
|---|---|---|---|---|
| All (883,217 moves) | 54% | 75% | 83% | 85.4% |
| They play it often (10% of their games) | 59% | 80% | 87% | 88.8% |
| Met once in 50 or more games | 47% | 68% | 77% | **80.9%** |

- When the opponent chose the opening, the last row is 80.8%. 2000 to 2199: 80.0% in all, 73.7% in openings met once. Blitz and rapid differ by less than a point.
- By half-move after the position, 1 to 6: 82, 87, 87, 87, 89, 87%. By opening: from 79% (Grünfeld, Four Knights) to 90% (Ruy Lopez Closed, Two Knights).
- Both players' moves in a row, everything counted: 2 in a row 73%, 3 in a row 65%, 4 in a row 57% (2000 to 2199: 64, 53, 45%).
- **Walking in by choice flatters the number by about 5 points** (85.4 against 80.9%). **How many of the 40 does a 2200 know?** About half, if knowing means three right in a row in an opening they don't play (77 x 81 x 84%, multiplied). After 90 to 120 games the middle player has met 9 of them, and 3 of them three times.
- **Three positions of three moves, openings they nearly never play:** an honest 2200 misses 3 or more of 9 in 24%, 4 in 10%, 5 in 3.3%, 6 in 0.9% (2,737 people; the other half of the people gives the same within 0.7 points). At 2000 to 2199, 6 or more is 3.4%. A mark at 6 of 9 is fair and catches little, so add these up softly.
## Seconds for a known move
| 2200+ | Half within | 95 in 100 within | Over 8 s | Over 15 s |
|---|---|---|---|---|
| Own line, blitz | 1 s | 3 s | 0.4% | 0.1% |
| Own line, rapid | 1 s | 6 s | 3.1% | 1.2% |
| Popular, blitz | 1 s | 4 s | 1.2% | 0.3% |
| Popular, rapid | 2 s | 12 s | 8.5% | 3.4% |

My pick for the try-out: 15 s for the first move of a position, 8 s for each later one, and a slow right answer never counts as a miss.
## What it can't say
- A passed check clears nobody: weaker players know their own lines too (O2: a real 1400 misses only 3.5%), and a cheater may have learned lines by copying them. Some of these accounts may use engines themselves. No real cheater is in any number here.
