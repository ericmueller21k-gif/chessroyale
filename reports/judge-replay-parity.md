# Judges' audits replayed after the fact: parity with the engine server

`packages/sim/scripts/judge-replay-parity.ts` (docs/decisions/2026-12-04-judge-verify-after.md). 300 recorded jobs (the job
builder of `judge-determinism.ts`; an honest device's quick part on the app's Stockfish 19 lite at 250,000 nodes), each with
the audit request the lobby sends (verdictMoves anchored on the agreed best; 2,000,000 nodes for one board, split into
the container's groups of 8: 218 of 300 jobs in 2 or more groups, 518 searches). Recorded as
`record 50 1`, `record 50 2`, `record 50 3`, `record 75 4`, `record 75 5` (seeded: the same jobs again); the raw files
(`reports/judge-replay-parity/`, 1.3 MB) stay out of the repository. The WebAssembly run covers the first 150.

## The host's copy of the engine server against the engine server

Both run the engine container's own program (`engine/server.mjs`) on the Dockerfile's native Stockfish 17.1 file, each in its own
process; B in another order, with an unrelated search before every request.

| Comparison | Jobs | Identical |
|---|---:|---:|
| A (in order) against B (shuffled, the engine busy first) | 300 | 300 |

## How far an honest device is from each reference

The worst difference in any move's loss between the device's board and the verdict built from the reference's numbers (points; what an
audit compares with `JUDGES.soloBlame`, 50):

| Reference | Jobs | Median | 90th | 99th | Max | 50 or more |
|---|---:|---:|---:|---:|---:|---:|
| Native Stockfish 17.1, 2M nodes (the engine server, and the host's copy) | 300 | 6.0 | 23.4 | 44.3 | 50.3 | 1 |
| Stockfish 19 WebAssembly, full network, 2M nodes (the host's own build) | 150 | 6.5 | 28.7 | 43.0 | 50.3 | 1 |

And the two references against each other (the worst difference between their verdicts' losses, a job):

| Comparison | Jobs | Median | 90th | 99th | Max | 50 or more |
|---|---:|---:|---:|---:|---:|---:|
| Native 17.1 against WebAssembly 19, both 2M | 150 | 4.5 | 15.6 | 35.5 | 36.3 | 0 |

## Time a job (this box: Xeon 2.3 GHz, three runs at once on its 4 cores)

Native: median 3238.0 ms, 90th 4428.0 ms. WebAssembly: median 9188.0 ms, 90th 10733.0 ms.
