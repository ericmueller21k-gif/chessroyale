# The boss levels without Maia, in line with the levels with her (Dec 23)

Read first: `rules-common.md`, `wave2-common.md` (this folder), `docs/areas/bosses.md`, `docs/areas/engine.md` if there is one, `reports/easy-stand-in.md`,
the decisions `2026-12-23-easy-stand-in.md` and `2026-12-23-stand-in-captures.md`, and `review.md` on `review/engine-dec23` (finding 1 and part 4).

**Why.** Eric, Dec 23: easy levels should be easy; a tester was beaten on the first round. The audit found one cause: while Maia is loading, has failed, or
can't run on the device, every level from Easy up plays at Stockfish's lowest setting (about 1320, with no blunders). A 1400 player scores 9% at Easy there, and 56% with Maia.

**Build.** `BOSS_STAND_IN` in `packages/core/src/settings.ts` covers every level Maia would play:
- Raise `upTo` step by step (1300 took Easy to 43% in 28 games) and add points to the draw table past 1400, until the levels come close to the same boss's with
  Maia: within about 10 points of score a level for the 1400 and the 2000 player, all 14 bosses together, and always in order from Very easy to Very hard.
- Where Stockfish's own strength already fits (the top levels, maybe), leave it alone. Simple beats clever: one table, no new mechanism.
- The tower's floors use the same setting: floor 14 and up without Maia must climb without a cliff. Very easy and floors 1 to 13 don't get harder.
- `maxLoss` stays under `BOSS_CHECK.throwLoss`, so an honest device never looks like it threw a game.
- The Hidden Boss, Santa's match and the Abominable Snowman, whose moves are made elsewhere: say what this does to them, and change nothing about them.

**Measure** with `tower-sim.ts win`, on GitHub's machines where it can run there (`.github/workflows/batch.yml`; `docs/areas/ops.md`, "Batch jobs"): with and without
Maia, 1400 and 2000 players, enough games that a level's total is good to about 5 points. One tuning pass, one final run. Numbers go in `reports/easy-stand-in.md`.

**Tests:** the existing stand-in tests and the boss kit; a test that every level's stand-in is harder than the one below it by its numbers. List each changed check old → new.
Decision note of at most 250 words; area page; `npm run handbook:internal`.

Branch `claude/boss-levels-no-maia`. Lane: targeted (boss strength). Push, PR text in `notes/pr-body-boss-levels.md` on `claude/director-notes`, and send the director the sha
with one small table: score by level, with Maia, without before, without after. Don't open a PR.
