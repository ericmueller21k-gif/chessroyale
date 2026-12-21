# Brief: the Holiday Dungeon, a second extra life and four presents moved (Dec 21)

Fresh helper, after #1602 has merged (same files). Opus, effort high. Lane: targeted, with `full-e2e` for part 4. New branch:
`git fetch origin main && git checkout -B claude/dungeon-easier origin/main`. Read `notes/briefs/rules-common.md`, docs/areas/dungeon-tokens.md,
reports/dungeon-balance.md, packages/app/src/dungeon-tokens/maze.ts, state.ts. First `node scripts/impact.mjs <files>`.

Eric, Dec 21, asked about moving the four deep presents: "yeah, you can move the presence [presents]. That's fine." On Holly at 900: "I would
not. I guess you can add an extra life if it's not that much additional work to do. That's fine." So Holly stays at 1200.

Do:
1. **Two extra lives:** `DUNGEON_TOKENS.lives` 1 → 2. Every place that shows or says it: the tray's heart (two hearts, each greyed as it's
   used, same tray size), the fight's line ("If you lose, you use your extra life."), the loss line, the aria labels, the Handbook. Whole,
   plain sentences, right for two left, one left and none. A run saved before this keeps the lives it had.
2. **Four presents moved** to the mouths of their pockets: (13, 29), (3, 10), (1, 8), (5, 1) in the report's coordinates. Off the way to
   Santa but only a step or two from it, never on the shortest line, never in a minion's sight. Check what a saved run's `opened` list does
   with a moved present (opened stays opened; none can be opened twice for more), and the maze's own tests.
3. **Re-run the sim** (`npm run sim:dungeon`, 2 minutes) and give the new numbers for a 1200 player: careful, typical, careless, the cap.
   Tokens stay unlimited on main: don't switch the limits on.
4. **From #1602's review** (`notes/delta-review-dungeon-save-followups.md` on claude/director-notes, read it first): Should 1 (one phone can lose
   its play when the wall of ice changes the run between two sends of one stamp; the fix is written there), Nit 1 (a second tab writing an older
   run over the device's), Nit 2 (a refused move must not walk into a fight) and Nit 4 (the random-order test sees both). A failing test first
   for each. Nit 3 needs nothing. This touches saves, so the PR gets `full-e2e` and a short delta review.
Stills: the tray and the fight line at every key size; the map before and after, to `stills/dungeon-easier`.
Prove: typecheck, the dungeon's unit tests, the touched e2e, `impact.mjs --diff`. A five-line decision note. PR body to
notes/pr-body-dungeon-easier.md; report to the director (session_01JuCWRvS8s1R844zXALBNfq) with send_message. About an hour and a half.
