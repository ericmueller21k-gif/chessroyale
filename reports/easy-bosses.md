# Easier bosses: win rates before and after (Dec 23, 2026)

`npx tsx packages/sim/scripts/tower-sim.ts win <rating> <case> <games> <seed>`; `SIM_SET=before` plays the old numbers, `SIM_BRAIN=stockfish`
a device without Maia. One setting. The player is Maia at the rating: it doesn't know the bosses' powers, and it often stalemates a won game.
A battle counts as won only when the player wins it: a draw, or 60 of the player's moves without a decision for them, is a miss.

| Case | 600 before | 600 after | 800 before | 800 after |
|---|---|---|---|---|
| Floor 1, bosses as dealt | 50/60 (83%) | 51/60 (85%) | 56/60 (93%) | 57/60 (95%) |
| Floor 1, Big Boy | 33/40 (83%) | 36/40 (90%) | 37/40 (93%) | 38/40 (95%) |
| Floor 2 | 17/20 | 13/20 | 18/20 | 17/20 |
| Floor 3 | 14/20 | 17/20 | 16/20 | 17/20 |
| Floor 4 | 15/20 | 16/20 | 17/20 | 19/20 |
| Floor 5 | 7/20 | 14/20 | 11/20 | 18/20 |
| Very easy, Big Boy | 8/20 | 16/20 | 13/20 | 19/20 |
| Very easy, Boingo | 7/20 | 15/20 | 14/20 | 20/20 |
| Very easy, Ginger | 6/20 | 16/20 | 15/20 | 20/20 |

- **Clear gains:** Very easy (all three bosses together: 600 from 21/60 to 47/60, 800 from 42/60 to 59/60) and floor 5.
- **Within chance:** floors 1 to 4. (Floors 2 to 4 have two or three bosses, already at Maia's lowest, 600; only their draw is looser.) Floor 1 sits on the aim (85% and 95%) without showing that it got easier, and floor 2's drop at 600 is
  the size luck gives in 20 games.
- **What's left on floor 1:** of the 600 player's 9 misses, 7 are stalemates; of the 800 player's 3, 2 are.

## Without Maia: nobody wins floor 1

A device where Maia fails, or isn't loaded within 20 seconds, gets Stockfish instead. The same floor 1 at the new numbers: the 600 player won
**0 of 20** and the 800 player **0 of 20**. Stockfish's limited strength stops at 1320, the guard takes out its blunders, and at most one move in
four is a small slip, so the floor's 600 never reaches it. Fixed the same day: [easy-stand-in.md](easy-stand-in.md).

## Every boss alone on floor 1

The 600 player, Maia playing the boss, the numbers of Dec 23: 10 games each, 20 for a boss under 8. Moo with his Full Moon still at the
engine's best (since changed: [easy-stand-in.md](easy-stand-in.md)).

| Boss | Won | The player mated | Stalemate | Reached 60 moves |
|---|---|---|---|---|
| Boingo | 10/10 | 0 | 0 | 1 (counted as a win) |
| Grex, Chub & Chirp | 10/10 each | 0 | 0 | 0 |
| Alfil, Hollow, Sawyer | 9/10 each | 0 | 1 each | 0 |
| Babur | 17/20 | 0 | 3 | 0 |
| Big Boy | 16/20 | 1 | 3 | 0 |
| Ginger, Folio, Smudgy | 8/10 each | 0 | 2 each | 0 |
| Wrangler | 8/10 | 1 | 1 | 0 |
| Puddles | 14/20 | 0 | 3 | 5 (2 counted as wins) |
| Moo & Moon | 7/10 | 3 | 0 | 2 (counted as wins) |

Outside Puddles and Moo, 16 of the 18 games not won were stalemates. Puddles never mated the player: his games run long (35 moves a win,
where most bosses' take 17 to 25).

## Big Boy

With Maia, his floor 1 is no harder than the other bosses' at these samples. In the 80 games after the change he mated the player twice, on moves 5
and 7, against the 600 player.
