## Residents' rating spread reaches pooled players' ratings

Closes fair play's open item "Residents' ratings" (#1139 delta 2 review, D3). **Lane: targeted** (matchmaking and fair play: the residents' program, its settings, and the residents' sign-in route; see "Stored data" below).

### What changed
- `RESIDENTS.ratings.top` (settings.ts): 35% of residents (picked by their own name's hash; everyone else keeps their bell rating exactly) take a rating spread evenly over 1,800-2,900.
- The residents' gate (`scripts/residents/gate.ts`, moved out of `resident.ts`) lets in a resident of a rating band nobody in line holds first (`RESIDENTS.duel.queue.bands`: 1,400 / 1,900 / 2,300 / 2,600; `maxWaiting` 3 → 5).
- Past Maia's top (2,500), a resident plays Maia's draw at 2,500 and, on a share of its moves, Stockfish's best at 50,000 nodes: 0 at 2,500 rising to 0.5 at 2,900 (`RESIDENTS.strength`). Stockfish runs in its own process, started on the first such move. If it fails, the resident plays Maia's move.
- `scripts/residents/spread-estimate.ts`: an estimate of a pooled ticket's wait by rating. It uses the real profiles, gate rule and `pairUp` with the server's `poolMayMeet`/`residentTakes`, 30 residents online and no people in line. It takes seconds to run.

### Measured (the estimate, 300-400 trials a rating)
| Pooled at | Before: median / 90th | After: median / 90th |
| --- | --- | --- |
| 1,200 | 3 s / 19 s | 1 s / 24 s |
| 1,600 | 14 s / 44 s | 14 s / 44 s |
| 2,000 | 54 s / 84 s | 14 s / 54 s |
| 2,300 | 80 s / 134 s | 5 s / 59 s |
| 2,600 | 206 s / never in 5 min | 10 s / 71 s |
| 2,800 | never | 14 s / 74 s |

Medians are now flat across ratings. The top's 90th percentile (about 70 s) depends on how many top residents are free between games. Raising `targetOnline` to 40 brings 2,600's down to 39 s, but costs more Maia time on the host, so I left it out (decision note).

### Engine cost on the residents' host
About 27 of the 200 residents sit past 2,500, so about 4 are online at a time. Each Stockfish search takes about 0.1 s on one core (measured: 50k nodes, the lite build in Node). With about 1 in 4 of their moves coming from Stockfish, that's roughly 1% of a core and one more Stockfish process (tens of MB). **Same host (standard-2, about $52 a month): no change.**

### A moved resident's rating (the director's follow-up)
The queue reads a resident's earned 1 v 1 rating (Glicko, started at 1,500). A resident moved onto the top spread would have kept its old earned rating (about 1,500) while playing at up to 2,900. Until it climbed, it would have beaten honest players near 1,500 and taken their rank points. Now the program sends its label on sign-in (`POST /api/admin/residents`: `label`, plus `before`, the bell label it played at until Dec 2). When the label differs from the last one kept (D1 `meta`, key `resident-label:<id>`), the server sets the resident's `ranked_1v1` rating to the label, with a placement's deviation (350), once (`residentLabel`, residents.ts). Its games, results and ladder stay. A resident with no 1 v 1 row yet gets one at the label. Residents whose label didn't change keep their rating as it is.

**Stored data:** this writes residents' own `ranked_1v1` rows and a `meta` key. There's no schema change, and it never touches a person's row. I've left it in the targeted lane; the director decides whether it goes full.

### Player-visible
None directly: residents in 1 v 1 now range up to about 2,900 in strength.

### Checks changed (old → new)
- `residents-program.test.ts` "rate along the bots' bell curve: 600 to 2200 in steps of 100, around 1150" → "…(each as before), or evenly over the top spread": the bell residents keep their exact ratings and mean, about `top.share` of residents are on the spread, and every 100-point step from 1,800 to 2,900 is held.
- Added: `residents.test.ts` "a resident moved up the spread has its first ranked game paired and rated at its new label…": before the move, its earned 1,480 meets an honest 1,500 at once; after, its record and ticket are 2,700 with RD 350, it meets a 2,600 at once and not the 1,500, and the change happens once.
- Added: `residents-program.test.ts` (Stockfish's share by rating; the gate lets in an open band first), `duel-queue.test.ts` (a pooled ticket at 2,600 meets any resident of its band within 28 s, ranked's measured honest 90th percentile; at 1,200 it meets the residents near it at once, as before).
- None removed.

### Tests run
`npm run typecheck`; `vitest` on `residents.test.ts`, `residents-program.test.ts`, `residents-start.test.ts`, `duel-queue.test.ts` (90 passed) and `packages/core/test/ranked.test.ts`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtZ8Vo2HUnqosmebna
