# The release on people nobody has tuned on: the option and its pass mark

**Written Jan 1, 2027, before anyone ran it. The director agreed to it as it stood at 98aa44d51, and
changed one line since (below), before anybody opened the people. No other number changes.** The run is
`way-out-unseen.ts`, and it reads the 246 people once.

**The answer (Jan 1, 2027): it passed, all 28 lines, on the one read.** 211 of the 246 counted, 21 of them the likeliest tenth, with no gaps. The
changed line got 0.00 points over today's, and the old "nobody" would have passed too. The whole table is `way-out-246.txt`. It is never run on
them again. `release.odds` has been on since.

## The option, frozen
"b4" in `release-options.ts`, `three(2, 4, 15, "third", -1)`, beside today's release, which still lets out everybody it lets out now.
Pool games are read as the two-game rule reads them (won positions, the exact move, both readings, the worse one counting). A player is let
out when all of these hold:
- At least 4 games with 4 or more readable moves, and 15 counted moves over the stay. (In practice 5: four games can't reach the odds below.)
- A person is 7 times likelier (2 in natural logs) than each of three engine users: on every move, on 3 moves in 10, and on every move of a third of the games.
- No single game is above -1 in either reading.
- The same games are below watch together.

## The run
- The 246 unopened people of `choose`, 12 games each, with today's rule on the same draws. 40 pool games a stay, and 20 ordinary games after it.
- Cheaters are the same people with the choices of Stockfish 19 (full network) and Stockfish 16 (as on a phone) put in. The engines are asked
  before any reading, as `two-games-mixed-ask.ts` does.
- The script is written, tried on the files already used, and committed before the people are opened.

## Who the 246 are, and what opening them means (written before the read; no number changed)
- Nobody has set a 1 v 1 number on them. They aren't unread for everything: the exam's helper ran the live rules over all 546 of `choose`.
- The 300 took the tagged people first. The 246 have 33 tagged strong, 12 new, 2 improvers and nobody prepared or titled. **A pass says little
  about improvers and prepared players, and mustn't be quoted as covering them.**
- A person counts with at least 7 of their 12 games inside Maia's range, and the rest are only counted. That leaves about 200, so the likeliest tenth is about 20 people.
- A cheater is the same person's first six games inside the range, as in the "seen" numbers.
- Asking the engines and `check` need the positions, but print only progress and counts. The read is the first step that prints a rate.
- If the read stops before it prints a rate, it may be fixed and run again. After any rate is printed, it may not.
- The rehearsal is on the 300, who are already used. It shows that the script works, and nothing is tuned on it.

## Honest people ("seen" is from the 252 already used)
| Group | Out within | Pass | Seen: b4 | Seen: today |
|---|---|---|---|---|
| Everybody | 10 / 20 | 90% / 97% or more | 95 / 99 | 80 / 96 |
| The likeliest tenth | 10 / 20 | 80% / 95% or more, and 10 points over today's within 10 | 90 / 99 | 66 / 94 |
| The tenth, half of each game | 10 | 50% or more, and 10 points over today's | 68 | 46 |
| The tenth, read 1.5 times too low | 10 | 3 points or more over today's | 43 | 34 |
| Everybody let out, pooled again within 20 ordinary games | | 1 in 100 or fewer | 0 | 0 |

## Cheaters (both engines averaged; "over today's" is on the same draws)
| Kind | Out within 20 pool games | Seen: today, b4 | Out, and still out 20 ordinary games later | Seen: today, b4 |
|---|---|---|---|---|
| The best move always | nobody | 0, 0 | | |
| Best half the time; any of the top 3 | 0.5 points over today's or less | under 1, the same | | |
| Only the 2nd or 3rd | 1 point over today's or less | 8, 8 | 1 point over or less | 0.7, 0.7 |
| 3 clean games, then the best move always | 1% or less | 0.5, 0.7 | 0.25 points over or less (changed, see below) | 0, 0 |
| 1 clean game, then 1 | 2 points over or less | 4.6, 4.8 | 2 points over or less | 0.7, 0.7 |
| 2 clean, then 1 | 7 points over or less | 15, 19 | 4 points over or less | 6.8, 8.4 |
| 3 clean, then 1 | 10 points over or less | 30, 36 | 6 points over or less | 12, 15 |
| The best move on 3 moves in 10 | 14 points over or less | 47, 55 | 12 points over or less | 42, 49 |
| After their first 8 moves | 3 points over or less | 19, 20 | 3 points over or less | 15, 16 |
| In their first 8 moves alone | 10 points over or less | 18, 23 | 6 points over or less | 11, 14 |

## The one line changed (Jan 1, 2027, by the director, before anybody had opened the 246)
- **3 clean games, then the best move always, out and still out 20 ordinary games later.** It was "nobody". It is "at most 0.25 points over
  today's, on the same draws", which is about 4 stays of 1,600.
- **Why:** in 9,120 such stays on people already used, today's rule left 4 out and b4 left 5, on two people. The old line would have
  failed a third to half of the time by luck, for today's rule too. 0.25 is the smallest change that removes the coin flip.
- **Checked first** on resamples of whole used people: luck alone fails the new line less than 1 time in 5,000 as
  seen, and 1 in 50 when the rare stays are made four to five times commoner and all put on one person. The read also says whether the old line
  would have passed, for both rules.
- All the cheater lines together fail by luck in 3.4% of reads, by the 1 v 1 helper's count (10,000 reads drawn from the 114 used people).
- No other number moves, and none will: after this, a failed line is a failed line.

## What the answer means
- Every line passes, or it doesn't ship and the director hears which line failed and by how much. No number is set again on these people.
- The brief's own line (under 1% of those on any of the top 3, or on the best move half the time, within 20) is told beside it for both
  rules. A miss that today's rule has too is today's rule's, and the director hears that as well.
- Told beside them and deciding nothing: b3 (b4 without its single-game line), and how many of each kind are pooled at all in 20 ordinary games.
