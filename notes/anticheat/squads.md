# Squads' own evidence (J7)

**Handoff (Jan 1, 01:30Z, first version; the real people's table comes next).** Branch `claude/anticheat-squads`. Nothing is live.
1. Squads can have its own reading. Built and tested as a pure function: `packages/anticheat/src/squads-read.ts`, in the surge's shape.
2. It needs one stored thing: 18 small counts a match, in the match's summary. Without them it only sees the newest 3 days.
3. Simulated, it finds far more than the crowd's match scores do on the same Squads matches, at an equal honest rate.
4. Maia's prices find the most, but need our host to price Squads picks. That is a second step.
5. Real people's moves are being scored now (Lichess, March 2016, 280 players chosen, about 125 will be done by 02:20Z).

## What a Squads match stores today
| Stored per pick | Note |
|---|---|
| position, move, the judge's best and its first 8 moves | from other parties' devices |
| points lost, the next best move's gap, moves within 2 points | enough for the tally |
| seconds to the **last** choice | not to the first; somebody who changes their mind looks slow |
| skipped: a teammate's same pick made first, a Stockfish token's lines, blocks | never counted |

- One row a lobby, about 49 picks on average, 20 of them counted (simulated lengths: 23, 60 or 90 picks).
- **The picks are deleted after 3 days** for a player nobody flagged, 30 days for a flagged one. The summary stays.
- Not stored: looks away (always 0), the clock, a rating beside the match, how many moves are within 1 and within 5 points.

## Which Readers fit
| Reader | On Squads today | What it lacks |
|---|---|---|
| Crowd, match scores (`full-file.ts`) | runs | measures each match against that match's own strength, so part-time users vanish |
| Squads, every pick (new) | runs for 3 days back | the 18 counts in the summary |
| 1 v 1, every move; 2nd or 3rd choice | no | two small counts a pick (moves within 1 and within 5 points) and our host's Maia prices |
| The room record (`crowd.md`) | no | there is no room: teammates see each other's picks |
| Seconds on plain recaptures (decoy lane) | not as it is | the seconds to the first choice; the lobby knows them and drops them |
