Title: Auto Chess: one copy of its rules, shared by the app, the server and the sims

**What changed.** Auto Chess's rules moved from `packages/app/src/autochess/` to `packages/chess/src/autochess/`, imported as
`@chessroyale/chess/autochess`: types, armies, the shop, levels, gold, the reveal, the move step, positions, the fight, the bot, lock-in and
the meeting's lines. This is the first of the PRs for a casual game between two people: the server has to decide everything there, and it
can't import the app's code.

**Player-visible changes:** none. No rule, number or text changed.

**Files**
- New: `packages/chess/src/autochess/index.ts` (the package's entry) and the `./autochess` export in `packages/chess/package.json`.
- The screen, the app's own Auto Chess files, the sims and `e2e/autochess-board.spec.ts` import from the new place.
- `e2e/areas.json` and `scripts/impact.mjs` know the new folder. The area page and a decision note are updated.

**Checks changed:** no check's expectation changed, and none guards a rule in `docs/rules/eric.md`.
- Eight unit test files moved with the rules to `packages/chess/test/`: stars, shop, odds, move, lockin, level, reveal and rules.
- `autochess-match.test.ts` stays in the app because it also tests the app's words.
- `packages/chess` typechecks its tests and the app didn't, so two type slips came up. I fixed them: a renamed type import in the reveal
  test, and one array given its type in the stars test.

**Tests run here**
- Typecheck passes for the four parts touched: chess, app, sim and e2e.
- Unit: 18 files, 306 tests passed after the move; the eight moved files passed again in their new place (148 tests).
- The app builds, the engine's worker included.
- `e2e/autochess-board.spec.ts`, phone: 7 tests passed, one of them playing a fight to its result, then my own time limit stopped the run.
  The rest of that spec, `e2e/autochess.spec.ts` and the computer's runs are left to CI.

**Lane:** targeted (a pure move). `packages/chess/package.json` is a shared file, so CI runs the whole e2e suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
