# Case reader B: a model that learns

Branch `claude/case-reader-b`. Newest first. Builder A doesn't read this page until both have had one exam run.

**How it works.** A small network (about 50,000 numbers) reads all of a player's judged games in order and gives each counted move a number per story. A player's score is a starting value plus the sum, so evidence grows with games and the moves that weighed most can be named. It learns from honest games with engine moves planted by a random generator, and from the same games edited with moves a person would play, labeled honest, so it can't learn to spot the editing. Results, the second engine's moves and positions are left out. Code: `packages/anticheat/src/case-reader-b/`, `packages/sim/scripts/case-reader-b/`.

**No result on real people yet.** Every number below comes from stand-in players made from the repository's own simulated positions. They test the pieces, and say nothing about how well it reads real people.

## Dec 31, later: more weight on honest look-alikes, and a longer training run

Still stand-ins: 200 held-out players, 1,600 cases, 30 games. Every bar at 20 per 1,000 of those 200 players as they were (4 players set each bar).

| Share flagged | Cases | Today's rules | Boosted trees | Network, whole player | Network, own game only | Network, each move alone |
|---|---|---|---|---|---|---|
| Engine users, all kinds | 800 | 60% | 94% | 98% | 98% | 98% |
| Spikes | 355 | 51% | 93% | 99% | 100% | 99% |
| Honest, prepared openings | 86 | 26% | 15% | 12% | 12% | 24% |
| Honest, a good stretch now and then | 54 | 9% | 9% | 30% | 32% | 19% |
| Honest, stronger than their rating | 64 | 5% | 6% | 11% | 13% | 17% |

- Alive: prepared players fell from 61% to 12% for the whole-player network.
- Not good enough: good stretches and players stronger than their rating are flagged more than by today's rules.
- Reading the player as a whole adds nothing to the catch here. Whether it does on real people is the first thing to measure.
- Two things changed at once (the weights and the length of the training), and 100 more players were learned from, so I can't say which one helped.

## Dec 31, first

- **The pieces, checked.** The TypeScript reader matches the trained network to within 0.00005 and takes about 60 ms for a player with 30 games, in my container.
- **First comparison, 200 stand-in players (1,600 cases), 30 games.** Every reader's bar was set at 20 per 1,000 of those same 200 players as they were, so 4 players set each bar: rough numbers.

| Share flagged | Today's rules | Boosted trees on averages | Network, whole player | Network, own game only | Network, each move alone |
|---|---|---|---|---|---|
| Engine users, all kinds | 60% | 92% | 93% | 97% | 96% |
| Spikes (runs of 2 to 8 moves) | 51% | 92% | 93% | 98% | 97% |
| Honest, prepared openings | 26% | 11% | 61% | 57% | 62% |
| Honest, a good stretch now and then | 9% | 11% | 17% | 37% | 30% |

  - Not good enough: it flags far too many prepared players. The trees do best there.
  - Seeing the player's other games didn't raise the catch. It did lower the false flags on good stretches (17% against 37%), on 54 cases.
  - The stand-ins reuse a small set of positions, which may make every reader look better than it is.
- **Dead: matching the second engine's moves.** Trees caught 89% with it against 69% for today's rules in an early run, but the planted moves came from that same engine. A real engine user's engine isn't known, so the field is out.

**Next:** real players, prepared with the exam helper's command. First the whole-player network against the move-alone one, then kinds held out of the learning.
