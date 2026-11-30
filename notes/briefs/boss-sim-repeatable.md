# The boss sim repeats itself (Opus, medium, about 45 minutes; the `engine` lane)

**Why.** #1107's helper found `packages/sim/scripts/boss-sim.ts` (e.g. `raid alfil,hopper,smudgy,gardener 1 7 4`) gives different
numbers when main is run twice, even with Stockfish's clock-seeded Elo draw and `performance.now` pinned (Stockfish itself repeats at
fixed nodes). So a boss change can't show "the same numbers before and after", the cheapest proof there is. Read `CLAUDE.md`,
`.claude/agents/engine.md`, the sim script, and how it drives Stockfish (`packages/chess/src/uci.ts`, `node.ts`).

**The job.** Find every source of run-to-run difference (a time limit instead of nodes or depth, `Math.random` or `Date.now` in the
sim, the runner or a boss's brain, worker or engine ordering, a clock-seeded `UCI_Elo`, map or set iteration over something
time-ordered). Make the sim repeat exactly given its seed, at its own settings, without changing what it measures or what a real
match does: a sim-only switch (or the sim passing a seed and nodes it already could) is right; a change to live play is not, unless
it's a plain bug. Then add one check that two runs of a short sim give identical output (a unit test if it runs in under about 30 s,
otherwise a documented script step).

**Prove it.** Two runs of `raid alfil,hopper,smudgy,gardener 1 7 4` (or the shortest run that showed the difference) byte-identical;
the typecheck; the touched packages' unit tests. No fuzz, no e2e.

**Lane:** targeted. Decision note `docs/decisions/2026-11-30-boss-sim-repeatable.md` (about five lines); the engine area page's sim
line. Push to `claude/boss-sim-repeatable` at each real step; PR body to `notes/pr-body.md` on your branch (under 30 lines). Don't
open the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
