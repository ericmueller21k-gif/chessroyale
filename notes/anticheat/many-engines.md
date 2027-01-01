# Engine users on many engines (J5, claude/anticheat-many-engines)

**Hand-off (Jan 1, 02:30Z)**
1. **Today's 1 v 1 reading leans on the engine being a modern one.** With an older engine, or a modern one set very weak, each engine move gives under a third of the evidence, and in the two worst cases none at all.
2. Every move from the two worst (D, E): 27% and 14% of simulated users flagged within about 12 games, against 86% with a modern Stockfish.
3. `refit+move late` gets part of it back: 59% and 35%. On 40% of moves, nearly nobody using D or E is found by any reading.
4. Search depth hardly matters for a modern Stockfish: phone speed, 60,000 nodes and a deep search read the same.
5. **What must be fixed:** the reading expects an engine user to make almost no mistakes by our judge's count. These engines make 13 to 21%. Not tried here: a second picture of an engine user who errs more, at an equal honest rate.
6. **Still running:** GitHub run 53066926609 (8 runners; four had started by 02:21Z). Its output is sealed. This session's box holds the key, and the director was sent a copy sealed to theirs.
7. **To read it:** unzip its artifacts, then `data.ts open <dir>`, `data.ts labels`, and `read.ts` with `ENGINES=1` and the ideas lane's frozen fit, in a new `IDEAS_SET` holding the same `key.pem`.
8. Which engine is which letter goes to the director by message, not on this page.

## How it was measured
- **People:** 37 real players from Lichess's September 2026 database (34 at random, 3 improvers), 441 games, 4,104 counted moves. Only names the frozen fit never saw; nobody marked. One is read at 2100 or more.
- **Engine users, all simulated:** each counted position was put to seven engines or settings, and the engine's move takes the person's place on a share of the moves. Every engine gets the same people, positions and habits, so a difference comes from the engine.
- **Bars:** today's (one game 8, two games 11, a run 14), the same for every row. So the honest rate is the same down a column, though 0 of 37 can't show what it is.
- **A trap for other lanes:** a planted move outside our judge's best 8 used to be dropped without a word, and the person's own move stayed. That's about 1% of a modern Stockfish's moves and up to 7% of an older engine's. Here the judge scores it, as it does a real pick.

## Evidence a move
Natural log of how much likelier the move is from an engine user. Below 0 speaks for the player.

| Engine followed | Counted moves | Our judge's best | Near the best | Called a mistake | Evidence a move, today | `refit+move late` | `refit+move after` |
|---|---|---|---|---|---|---|---|
| The honest people themselves | 4086 | 26% | 44% | 36% | -0.710 | -0.944 | -0.999 |
| Our judge's own best | 4086 | 100% | 100% | 0% | 0.781 | 1.076 | 1.151 |
| Modern Stockfish, full network (what other lanes plant) | 4086 | 62% | 83% | 6% | 0.439 | 0.521 | 0.556 |
| Modern Stockfish, phone speed | 4086 | 62% | 82% | 6% | 0.421 | 0.522 | 0.548 |
| Modern Stockfish, deep search | 1201 | 66% | 84% | 6% | 0.459 | 0.550 | 0.579 |
| A | 4086 | 52% | 72% | 13% | 0.129 | 0.134 | 0.129 |
| B | 4086 | 48% | 69% | 14% | 0.063 | 0.038 | 0.035 |
| C | 4086 | 46% | 67% | 16% | 0.017 | 0.029 | 0.031 |
| D | 4086 | 42% | 62% | 18% | -0.108 | -0.143 | -0.153 |
| E | 4086 | 40% | 60% | 21% | -0.189 | -0.248 | -0.260 |

A to E are four older engines and a modern one at a very weak setting. The deep search looked at one game in three; on those same positions phone speed gives 0.413 today, and the two can't be told apart.

## Flagged
Two simulated careers a person; the ranges draw people again.

| Flagged within about 12 games, per 1,000 (95% range, by person) | Today | `refit+move late` | `refit+move after` with the guard |
|---|---|---|---|
| Honest, as they played | 0 of 34 | 0 of 34 | 0 of 34 |
| Honest, 4 / 8 prepared moves planted in every game | 378 / 919 | 297 / 919 | 0 / 919 |
| Our judge's own best, every move | 919 (811 to 1000) | 919 (811 to 1000) | 919 (811 to 1000) |
| Modern Stockfish, full network (what other lanes plant), every move | 865 (756 to 947) | 865 (756 to 947) | 892 (784 to 973) |
| Modern Stockfish, phone speed, every move | 865 (756 to 947) | 892 (784 to 973) | 892 (784 to 973) |
| A, every move | 784 (622 to 919) | 865 (756 to 947) | 838 (703 to 946) |
| B, every move | 703 (567 to 838) | 838 (703 to 946) | 838 (703 to 946) |
| C, every move | 595 (432 to 730) | 757 (595 to 865) | 757 (595 to 865) |
| D, every move | 270 (134 to 406) | 595 (432 to 730) | 676 (514 to 811) |
| E, every move | 135 (54 to 243) | 351 (189 to 486) | 405 (243 to 541) |
| Our judge's own best, 40% | 473 (338 to 622) | 649 (500 to 771) | 689 (554 to 811) |
| Modern Stockfish, full network (what other lanes plant), 40% | 122 (27 to 216) | 243 (135 to 365) | 311 (176 to 459) |
| Modern Stockfish, phone speed, 40% | 176 (68 to 284) | 270 (148 to 392) | 297 (175 to 432) |
| A, 40% | 27 (0 to 68) | 122 (41 to 216) | 122 (41 to 216) |
| B, 40% | 27 (0 to 68) | 54 (14 to 108) | 68 (14 to 135) |
| C, 40% | 14 (0 to 41) | 54 (0 to 122) | 54 (14 to 108) |
| D, 40% | 14 (0 to 41) | 0 (0 to 0) | 0 (0 to 0) |
| E, 40% | 0 (0 to 0) | 14 (0 to 41) | 14 (0 to 41) |
| Modern Stockfish, phone: 25% | 27 (0 to 68) | 81 (14 to 149) | 108 (41 to 189) |
| Modern Stockfish, phone: 20% | 0 (0 to 0) | 27 (0 to 68) | 41 (0 to 81) |
| Modern Stockfish, phone: only when worse | 27 (0 to 81) | 108 (27 to 216) | 135 (27 to 243) |
| Modern Stockfish, phone: until comfortably ahead | 865 (756 to 947) | 865 (756 to 947) | 865 (756 to 947) |
| Modern Stockfish, phone: 2nd to 5th choice, every move | 230 (108 to 338) | 243 (121 to 365) | 243 (121 to 365) |

- **By level, today, every move:** under 1500 a modern Stockfish is found in 67% of careers, because low-rated games have few counted moves (3 to 6 a game for most). From 1500 on it's all of them. E is found in none of 20 careers at 1900 and up.
- **Until comfortably ahead** costs a cheater nothing in our eyes: found as often as every move, since decided positions aren't counted anyway.
- **Only when worse** is found in 3% of careers today and 11 to 14% by the new readings.
- **The branch has the ideas lane's 1e5a7aea9 merged in** (Jan 1, 02:28Z). The same 37 people give the same table as before the merge.

## The version with no engine's habits (ideas 6d80188b3, `STORED=1 SEAT=flat`)
It reads only what the live check stores and doesn't know how any engine picks between equal moves. Same people, same bars, 0 of 37 honest flagged. Flagged per 1,000:

| Engine followed | Every move: today / `move late` / `move after` with the guard | 40%: the same three |
|---|---|---|
| Modern Stockfish, phone speed | 865 / 865 / 865 | 176 / 243 / 284 |
| A | 784 / 838 / 838 | 27 / 122 / 108 |
| B | 703 / 838 / 838 | 27 / 41 / 54 |
| C | 595 / 730 / 730 | 14 / 0 / 27 |
| D | 270 / 486 / 568 | 14 / 0 / 0 |
| E | 135 / 270 / 351 | 0 / 0 / 0 |

It keeps most of the gain over today and loses about 5 to 11 points of it on D and E, every move.

## Not measured
- The deep check, the crowd's reading and the Squads score on these engines.
- Plain recaptures' seconds and other time readings: they don't look at which move was played, so the engine shouldn't matter to them, but nobody has checked.
- Players past Maia's range, careers longer than about 12 games, spikes (the checker has those), and how many real cheaters use anything but a modern Stockfish.

The checker (J8) has its own block on other people, with its own bars. The two aren't to be mixed.
