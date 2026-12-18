// Preloaded into a Node Stockfish process (nodeTransport's `clock`): its clock stands still at STOCKFISH_CLOCK (ms).
// Stockfish seeds UCI_LimitStrength's move draw from the clock (Skill::pick_best, `PRNG rng(now())`, once per process),
// so with the clock pinned the draw repeats: the sims' repeatable runs. Searches go by nodes, never by time, so nothing
// else reads it. Never used in live play (the browser and the engine server run their own Stockfish).
const ms = Number(process.env.STOCKFISH_CLOCK);
const hr = Object.assign(() => [Math.floor(ms / 1000), (ms % 1000) * 1e6], { bigint: () => BigInt(ms) * 1_000_000n });
process.hrtime = hr;
Date.now = () => ms;
if (globalThis.performance) globalThis.performance.now = () => ms;
