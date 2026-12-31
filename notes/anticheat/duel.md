# 1 v 1 rules: how games add up, and the way out of the pool

Branch `claude/anticheat-duel` (2b0fc98d8), scripts in `packages/sim/scripts/anticheat-real/`. Newest first. No live rule is changed.

## How moves are counted (every lane, please count alike)
- **Judged move** (the code says "counted"): a player's move that the check scores. The book, known theory, forced and decided positions and the like are left out. A real 1 v 1 game has about 10 a side.
- **Own move past the book:** every move the player makes after the book, judged or not. About 78% of the first 4 are judged, 67% of the next 4 and 49% after that (the cost helper's 30-game bank). So 12 own moves are about 8 judged ones, and 12 judged moves are about 20 own ones.
- Say which one a number means. On this page a plain "move" is a judged move, in the prepared rows and in the cuts.
- **The shared rule for prepared openings:** nobody goes up a step on a game's first moves alone; the later moves must also say so by themselves. 1 v 1 starts from a cut after 8 judged moves, still to be settled on real players. The crowd's cut is move 15 of the game.
- **The worst case** every lane tests: 12 own moves past the book prepared in every game. 12 judged moves is a further, harsher row.

**What it rests on.** Real players' games from Lichess (July 2026, names dropped), their own moves or an engine's planted in them, read with the devices' numbers and no deep check. A player's 20 or so games are drawn again to make longer stretches, and their rating stays fixed. Only 9 players at random are judged so far, so one player is 11%. The full batch comes about 00:15 UTC. Then each rule is picked on one half of the players and counted on the other.

## Dec 31

**The way out, over 100 games from the first pooling (alive).** `life-read.ts`. Each cell: games with engine help outside the pool / games inside it / sent to a person or locked.

| Who (9 each unless said) | Today: 10 solid games, then a person | A: 8 games, 60 moves, then a person | B: 3 games, 20 moves, then a person | C: B first, then A, then a person |
|---|---|---|---|---|
| Honest at random | – / 35 / 0% | – / 9 / 0% | – / 8 / 0% | – / 8 / 0% |
| Honest, rated 200 under their strength (48) | – / 35 / 0% | – / 11 / 0% | – / 9 / 0% | – / 9 / 0% |
| Honest, first 4 moves prepared | – / 41 / 89% | – / 12 / 100% | – / 11 / 100% | – / 22 / 78% |
| Honest, first 8 moves prepared | – / 10 / 100% | – / 10 / 100% | – / 10 / 100% | – / 10 / 100% |
| Every move | 0 / 4 / 100% | 0 / 4 / 100% | 0 / 4 / 100% | 0 / 4 / 100% |
| Every move, off while pooled | 2 / 35 / 89% | 2 / 11 / 100% | 2 / 9 / 100% | 3 / 24 / 100% |
| 30% of moves | 16 / 49 / 56% | 4 / 93 / 0% | 4 / 93 / 0% | 4 / 93 / 0% |
| 30% of moves, off while pooled | 19 / 36 / 67% | 30 / 13 / 78% | 30 / 12 / 78% | 42 / 28 / 33% |
| 20% of moves | 40 / 42 / 11% | 16 / 72 / 0% | 17 / 69 / 0% | 17 / 69 / 0% |
| Half the moves, 1 game in 2 | 13 / 43 / 67% | 16 / 32 / 67% | 16 / 32 / 67% | 19 / 49 / 11% |
| Spikes of 2 to 8 moves, 4 games in 5 | 5 / 35 / 89% | 2 / 54 / 67% | 2 / 54 / 67% | 2 / 57 / 67% |
| Spikes, half the games | 14 / 40 / 44% | 11 / 43 / 56% | 11 / 41 / 56% | 14 / 54 / 33% |

A, B and C also need the stay to be below watch, and the moves to point to a person by 2 or more against each of three stories: an engine on 30% of moves, on every move in 1 game of 3, and its 2nd or 3rd choice on 30%. The same may be met without each game's first 4 judged moves.
- **The evidence sets the pace, much more than the minimum number of games.** A minimum of 3 instead of 8 saves 1 or 2 games.
- **Out by 4 / 6 / 10 games, honest at random:** 0 / 33 / 44% at 2 points; 44 / 56 / 89% at 1 point. At 1 point, 33% of 30%-users are also out by 4 games.
- **A ladder with a second free stay looks dead:** hardly quicker for honest players, and more helped games for those who switch off while pooled.
- **Where the new rule is worse than today:** 30% of moves switched off while pooled (30 helped games against 19), and half the moves in 1 game of 2 (16 against 13).
- **Harder on honest people, in the pool sim:** simulated players who already look like an engine, the deep check emulated. In the first 10 of 30 runs, 46% of 138 got out by rule A, against 36% today, within 21 days or less.

**The lock (alive).** One stay of 40 pool games, locked by 3 / 4 / 6 / 40 games.

| Rule | Every move | Honest, 8 prepared | Honest, 4 prepared | Other honest (57) |
|---|---|---|---|---|
| Today, 2 times the review bars | 56 / 67 / 78 / 100% | 0 / 0 / 11 / 100% | 0 / 0 / 0 / 11% | 0 |
| "Nearly every move" at 12 | 67 / 100 / 100 / 100% | 44 / 89 / 100 / 100% | 11 / 11 / 11 / 22% | 0 |
| The same, 2 of it from after the first 8 moves | 56 / 78 / 89 / 100% | 0 | 0 | 0 |

So 3 to 4 games is enough for most every-move users, but only a lock that also needs the later moves spares prepared players.

**Dead**
- Counting an early spike when the player doesn't always play those moves there: real players almost never repeat a position past known theory (0.02 to 0.05 judged moves a game, 203 clean players' first 20 games), so an honest prepared player would look like a spike too.
- Leaving out only the run of strong moves a game opens on, in place of its first 8: it caught fewer spikes (33% against 56% within 20 games, 9 players) and spared prepared players no better.
- A second free stay in the pool: hardly quicker for honest players, and more helped games outside for those who switch off while pooled. The crowd helper found the same.
- Counting clean moves alone as the way out: at 120 moves it frees more part-time users than today.
- Setting a bar on fewer than 30 players: the numbers were nonsense, and the script now refuses.

**Not measured yet:** adding games up in new ways against today at the same honest rate, reading runs of moves together (for spikes), Eric's graph by rating, a 2500 playing like a 2800, and how much real strong players prepare.
