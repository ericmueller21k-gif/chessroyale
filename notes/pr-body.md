## The boss sim repeats itself

Two runs of `boss-sim.ts raid alfil,hopper,smudgy,gardener 1 7 4` on main gave different numbers (#1107). Now, given a seed, they're identical.

**The one cause:** Stockfish seeds UCI_LimitStrength's move draw from its own clock (`Skill::pick_best`, `PRNG rng(now())`), and the sim's boss moves use it (`playAtElo`). It runs in a child process, so pinning `performance.now` in the sim couldn't reach it. With that process's clock pinned, two runs' full UCI traffic (36,503 lines each) matched exactly. Nothing else differed: no `Math.random`, no ordering effect, and no time limit was hit at the sim's settings. The only other differences were the wall-clock timings logged (`ms`, `secs`).

**The fix (sims only; live play and the engine server don't change):**
- `createNodeEngine(options, build, clock)`: an optional pinned clock, applied by preloading `packages/chess/src/node-clock.cjs` into the Stockfish process.
- `raid`: each game gets a fresh engine pinned by seed and game, so `skip` repeats the full run's games too. `run`: its boss engine is pinned by seed.
- `raid` patch `{"noTimes": true}`: `ms` and `secs` written as 0, so rows compare byte for byte.

**Player-visible changes:** none.

**Checks:**
- New unit test `packages/chess/test/node-clock.test.ts`: two pinned engines play the same 12 moves at 1320 (about 1 s). It failed 3 of 3 runs without the pin.
- New script step `npx tsx packages/sim/scripts/boss-sim-repeat.ts`: a short raid (smudgy 1 7 4) run twice and compared (about 40 s; documented in `docs/areas/engine.md`). It is a script rather than a unit test because two runs take longer than about 30 s.
- Proof: two runs of `raid alfil,hopper,smudgy,gardener 1 7 4 '{"noTimes":true}'` are byte-identical apart from each run's tag. Typecheck and the `packages/chess` unit tests pass.
- Changed or removed test checks: none. `e2e/areas.json` lists `node-clock.cjs` as needing no browser test.

**Lane:** targeted (sim and Node-only engine transport). Decision: `docs/decisions/2026-11-30-boss-sim-repeatable.md`.

**Note:** because each raid game now starts with a fresh engine (a clear hash), raid numbers aren't comparable with runs made before this change. Time-limited searches (the gardener's waterings, the tiger's hoops) repeat only while they finish within their limits, as they do at the sim's settings.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtWXETQF67L3LSk7CL
