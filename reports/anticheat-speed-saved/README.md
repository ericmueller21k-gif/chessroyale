# Saved work: HunChess AntiCheat, speed and cost (Jan 1, 2027)

Saved before the pause so nothing lives on one machine. Not for main: take this folder out before this branch's PR.

## Patches: games past the range first in the 1 v 1 deep check (a draft, not approved)

Base: `d2d3ee84b56f3fdb10eda8fcb4785caff8ae6f82` (on main). `git apply --index patches/past-range-first-all.patch` there gives exactly the
tree of `7461360a8`. The numbered patches are the same work commit by commit, without the one merge of main between 1 and 2, so use the
whole patch to restore it. It goes in only if prepared strong players are at the no-read level at 4, 8 and 12 prepared moves, on new players.

## Results (`results.tar.gz`) and how to run them again

- `both-*.json`: the bank's counted positions, by today's five searches and by one. `v-plain.txt`, `v-refit.txt`: the matches played with each.
- `rp.json`, `rboth-*.json`, `real-final.txt`: 39 real people, 369 moves. Players are numbers; no names were kept.
- `strong-all.json`, `sp.json`, `sboth-*.json`, `strong-final.txt`: 103 strong real players' games, 102 with counted moves (1,147 moves).
- `rep-*.json`: the 1 v 1 queue's sim, by round (`fairplay-report-sim.ts`). `db-*.txt`: the queries' times.
- `second-bank.tar.gz`: 24 more games, generated but not yet priced. `scripts/bank2b.sh` does the rest.
- `scripts/`: the run scripts as used, with this machine's paths in `S=`. The sims they call are in `packages/sim/scripts`.

## One search instead of five (bank: 12 games, 5 matches a player)

| At review or more, per 1,000 | Five | One |
| --- | --- | --- |
| Strong honest, 2400 to 2700 (12,000 players) | 17.6 | 21.8 |
| Honest below 2400 (12,000 players) | 1.1 | 1.3 |
| Full engine | 795 | 860 |
| Another engine's top move | 977 | 980 |
| Engine on hard positions | 240 | 318 |
| Engine when their own move is a mistake | 176 | 206 |
| Blend of the first three | 99 | 111 |

Searches a position: 5.01 and 1.07.

Strong real players (rated 2250 to 2720, 85 with a full match) show the same rise: evidence up 0.94 a match (95%: 0.25 to 1.63), and 8 then
14 of 400 records at review or more, none at the ban bar. The records are drawn again and again from those 85 games, so they are not 400
separate people. By the rule set before the test (only if strong real players show no rise), one search does not go in.

## Shared answers with five searches: open question

`moveGroups` puts the player's own pick first, so two players in one position can get different searches (one position with 27 legal moves
has 21 different splits). A shared answer can therefore change a verdict. To measure first: sharing only where the split is the same, and
one fixed split for everyone with an honest-player check.
