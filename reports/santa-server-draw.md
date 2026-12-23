# Online Santa's moves on the server (Dec 23, 2026)

The Holiday Dungeon's Santa online is played by the engine server, which has no Maia. He's meant to play like Maia at 1600.

`SIM_SERVER=<level or draw> npx tsx packages/sim/scripts/tower-sim.ts win <rating> santa <games> <seed>`, with `SIM_LOOSE=<n>` for another
draw. The player is Maia at the rating. Only a win counts. Reaching 60 moves without one is a miss, and costs a life as a loss does.

## Before: no Stockfish level is easy enough

He played Stockfish at `levelForMaia(1600)`, 2333. The blunder guard, which never lets him give away more than 10 points, holds every level to
near perfect play.

| Stockfish level | 600 player | 1200 player | 1600 player |
|---|---|---|---|
| 1400 | not played | 0/12 | 0/6 |
| 1700 | not played | 0/12 | 0/6 |
| 2000 | not played | 0/12 | 0/6 |
| **2333 (before)** | 0/10 | 0/20 | 0/20 |

## Now: a draw of his own

`SANTA_MATCH.serverDraw`: how many points worse a move is when it's a third as likely as his best. A larger number is a weaker Santa.

| Santa plays | 600 player | 1200 player | 1600 player | 1200 and 1600 together |
|---|---|---|---|---|
| Maia 1600 (what he's meant to be) | 0/10 | 6/37 (16%) | 11/47 (23%) | 17/84 (20%) |
| Draw 2 | not played | not played | 1/10 | |
| Draw 4 | not played | not played | 0/10 | |
| Draw 8 | 0/20 | 4/25 (16%) | 4/35 (11%) | 8/60 (13%) |
| Draw 11 | not played | 6/20 (30%) | 4/20 (20%) | 10/40 (25%) |

Points he gives away a move, on positions from games between Maia 1500 and 1600:

| Santa plays | Positions | Points a move | Moves of 10 points or more |
|---|---|---|---|
| Stockfish 2333 | 240 | 0.3 | 0% |
| Maia 1600 | 360 | 3.3 (give or take 0.6) | 13% |
| Draw 8 | 240 | 3.0 | 11% |
| Draw 10 | 240 | 4.4 | 15% |
| Draw 12 | 240 | 6.3 | 19% |

**Chosen: 9.** The wins put Maia's Santa between 8 and 11, nearer 10. The points given away put him between 8 and 10, nearer 8. No games were
played at 9 itself. These samples are small, so the real win rates could be several points either way.

He differs from Maia's Santa in one way: more games run to 60 moves (17 of 35 at draw 8 for the 1600 player, against 2 of 47), and fewer end
with the player mated.
