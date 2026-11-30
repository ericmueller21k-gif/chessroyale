# The boss sim repeats itself (Nov 30, 2026)

- **Why:** #1107 found two runs of `boss-sim.ts raid alfil,hopper,smudgy,gardener 1 7 4` on main gave different numbers, so a boss change couldn't show "the same numbers before and after".
- **Cause:** one. Stockfish seeds UCI_LimitStrength's move draw from its clock (`PRNG rng(now())`, in its own process), which the sim's boss moves use (`playAtElo`). Pinning `performance.now` in the sim's own process couldn't reach it. With the Stockfish process's clock pinned, two runs sent and got back the same 36,503 UCI lines; nothing else differed (no `Math.random`, ordering or time-limit effect at the sim's settings).
- **Fix (sims only):** `createNodeEngine(options, build, clock)` preloads `node-clock.cjs`, which pins that process's clock. `raid` gives each game a fresh engine pinned by seed and game (so `skip` repeats the full run's games too); `run` pins its boss engine by seed. Live play and the engine server don't touch it.
- **Byte for byte:** `{"noTimes": true}` writes the wall-clock `ms` and `secs` as 0. Check: `npx tsx packages/sim/scripts/boss-sim-repeat.ts` (a short raid twice, about 40 s) and the unit test `node-clock.test.ts`.
- **Call made:** a fresh engine per raid game (a clear hash each game, as each real battle's engine) changes no rule, but its numbers aren't comparable with runs from before this change.
