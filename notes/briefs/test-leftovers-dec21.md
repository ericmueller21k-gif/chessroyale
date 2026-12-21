# Brief: main's flake, and two small test leftovers (Dec 21)

Main is red until part 1 is in, so do it first and push it on its own. Branch `claude/flake-friend-bots` from main. Read rules-common.md, wave-dec21.md (rules 7, 8),
docs/areas/ops.md ("CI e2e").

1. **The flake** (main 910c4be8, run 50915148203, desktop): `e2e/friends.spec.ts:252`, "friend bots": line 263 expected 8 `.fr-list .fr-row`, got 0. Find out why,
   from the run's trace (artifact `e2e-report-shard-N`) and the code. The test says the list loads with the account: is the list ever left empty after a
   reload for a real player? If the game is at fault, fix the game, with a test that fails first. Never a longer wait, a retry or a skip in its place. Then show
   it passes 20 times in a row on both projects. Report "ready for CI" at once.
2. **Then, on `claude/test-leftovers`:** town specs hold idle towns by default (one default in e2e/helpers.ts; `town-ranked.spec.ts` does it by hand), and
   `alfil.test.ts` checks `tusksCasts` 1, 2, then null, with "greyed" in the caps note. (SMALL.md has both.)
PR bodies to notes/pr-body-flake-friend-bots.md and notes/pr-body-test-leftovers.md.
