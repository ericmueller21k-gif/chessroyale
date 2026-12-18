# The 50 v 50's votes during the game: how much longer each option makes a game

Made by `packages/sim/scripts/crowd-midgame-sim.ts` (100 games an option, Blitz: at most 15 s a move), Dec 3, 2026. Design and
calls: [docs/decisions/2026-12-03-crowd-midgame-votes.md](../docs/decisions/2026-12-03-crowd-midgame-votes.md).

**Who wins with bots:** bots don't vote in these two votes, so a lobby of bots alone always plays on (Continue) at the same time (Same
time): 100 of 100 here. Only people change the game.

**"Play on or start over?"** after the first cut (move 14). Moves are the game's (both sides). Minutes come from two
models of a turn: a lobby of people (every turn to the move's limit, 15 s, + 4.5 s of reveal) and one person with bots (about
10.8 s a turn). A game that plays on takes about 38.4 minutes in the first and
21.2 in the second.

| Option | Moves played | Moves added | Reached the 1 v 1 | Minutes added, people | Minutes added, one person |
| --- | --- | --- | --- | --- | --- |
| Continue | 59.1 | 0 | 97% | 0 | 0 |
| Random opening | 69.5 | 10.4 | 99% | 6.7 | 3.7 |
| Restart | 72.9 | 13.8 | 98% | 9 | 4.9 |

The restart cards say "about 7 min" (Restart) and "about 5 min" (Random opening) at Blitz
(`restartMinutes`: 75% of the limit + 4.5 s a turn), between the two models above.

**"How much time from here?"** after the cut to 4 a side (move 33): the
time vote changes no move, only how long the 26.2 moves from the 4 v 4 on take. Minutes from there to the end:

| Option | Minutes, people | Minutes, one person |
| --- | --- | --- |
| Same time | 17 | 9.4 |
| Double time | 30.1 | 12.6 |
| Extra time | 17 + at most 8 | 9.4 + at most 1 |

Extra time's "at most" is every player using both extras (bots never do; a person only when their move's time runs out with no pick).

The stand-in judge decides only which moves are played; with it 2% of games ended before the 1 v 1. With the real judge some games
end early (3-15% in the rework's design), which shortens every option alike.
