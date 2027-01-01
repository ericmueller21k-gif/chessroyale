# The case reader's scored games (Jan 1)

Real games from Lichess's public database (June 2026, CC0), scored as our 1 v 1 judge does. Players are random numbers. The files are encrypted: each reader opens them with their own key.

**To read them** (Node 22, nothing to install): `node read.mjs <your key.pem> <out folder> [a1|c1|c1b]`. It checks every checksum, finds your unlock file and writes one `.jsonl` a part. Keep the out folder outside the repo.

| Files | Part | From run | Sides | Good | Players |
|---|---|---|---|---|---|
| `sealed/people-a1-0` to `-31` | learn, part 1 | 53063231357 | 3,000 | 2,952 | 100 |
| `sealed/people-c1-0` to `-7` | choose, first 8 shards | 53090161755 | 4,018 | 3,977 | 353 |
| `sealed/people-c1b-0` to `-23` | choose, the other 24 | 53098661825 | 12,362 | 12,107 | 511 |

Choose is `c1` and `c1b` together: 546 players, 16,380 sides, 16,084 good. 318 players have games in both, so join them by `p` and `n`.

- `unlock/<reader>.txt`: each file's key, locked to one reader: the director, the lead, helper 3, the modes helper and the people helper. A new reader can be added without scoring again: any of them can lock the keys to the new public key.
- `for-1v1/people-v1-300.sealed`: 300 of choose's 546 people, their first 12 good games each (3,600 sides), for the 1 v 1 helper's one test of version 1's second reading (Jan 1). Sealed to that helper's key alone; each line also has `tags`. `used-300.txt` lists who they are, by random number: after that test they're no longer unseen for a 1 v 1 rule. That helper hasn't been given the other 246.
- `for-1v1/fill/`: the same 300 people's other moves (run 53124073945, `anticheat-people/fill.ts`), 32 files, 3,600 lines of `{p, n, plies}`, for the same key alone. Decided moves with the judge's numbers and Maia, or `lost`; only-move and recapture moves with Maia.
- **The other 246 are used for 1 v 1 from Jan 1, 15:20Z on** (`for-1v1/used-246.txt`): given to the 1 v 1 helper for the one read of the release rule (claude/way-out, `WAY-OUT-PASS.md`). With the 300, nobody in choose is unseen for a 1 v 1 rule any more.
  - `for-1v1/second-246/people-v2-246.sealed`: their first 12 good games each (2,952 sides), as the 300's. The 300 took the rare kinds first: 2 improvers, 12 new, 33 strong, no prepared or titled.
  - `for-1v1/second-246/prices/` and `/asked/`: every other move's numbers (`{p, n, plies}`), and Stockfish 19 and 16's choices (`{p, n, at, more}`; not for games past Maia's range). From `anticheat-people/fill-ask.ts`, run 53160307406: 2,952 sides priced, 2,529 asked, none failed.
  - `for-1v1/rehearsal-60/`: the engines' choices for 60 of the 300, to rehearse that read on (run 53160288119: 720 sides, none failed).
- `SHA256SUMS`: every file's checksum (`sha256sum -c SHA256SUMS`).

**A line:** `p` the player, `n` the place among their games, rating, level, clock and result; `moves`, `think` (ms) and `clock` (s left) for every ply; `plies`, what the judge, Maia (`maia`) and the second engine (`other`, one player in three) said. The full types are `Planned`, `Line` and `Ply` in `packages/sim/scripts/anticheat-people/score.ts`. `{p, n, error}` is a game that couldn't be read: skip it.

**Part 1 only, 5 good sides:** a player who gave up the increment for half the clock still has it in `think`. With o = 0 for White and 1 for Black: if `clock[o + 2] <= 0.55 * base`, take `increment * 1000` off `think[i]` for that color's plies from i = 2 on, and set `clock[o]` to half the base.

Who the players are in our lists (rating band, weight, tags): `../people-table-<set>-to<n>.sealed`. Nothing of the exam is here.
