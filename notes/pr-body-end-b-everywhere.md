## Mockup B on every end page

Eric, Dec 13: "we want that on every other page… that's the better UI… unless there's a reason not to."

**What changed**
- Every end page now uses the 1 v 1's layout (mockup B): the boss result (alone and raids), the Battle Tower floor, the 50 v 50 and Squads (the knocked-out card and the results). The white XP box and its code are gone. `EndRewards` no longer takes `plate`; it always draws the one spot and the plate.
- One spot for the earned number (RP first on a ranked page, then XP or its "No XP" line in the same place). Under the page's own middle (the boss and your pawn, the tower's bosses, the podium, your squad) sits the plate.
- The 50 v 50 and Squads have their own rank row: the emblem big at the left and the rank's bar in its tier's color over the level's row. The row shows when the match can move your rank: an online, ranked 50 v 50 that isn't a party match, or a real Squads lobby, and you're signed in. It's decided as the page first draws, so the plate never changes size. `modeRankChange` (ranked.ts) counts the server's answer like a 1 v 1 change. A Squads rank still waiting on the other squads shows still and never counts late.
- Pages with no rank (Boss alone, raids, tower, test lobbies) show the level row alone at the plate's full width, like the 1 v 1's Weekly Cup page. It's the same 36 px row, so these pages are 44 px shorter than with the old 80 px box. The podium's rank box, Squads' rank line, the tower's tickets, the coin strip, quests and buttons are unchanged.
- Decision: `docs/decisions/2026-12-13-end-b-everywhere.md`. Area pages: ranked, crowd, squads, bosses, screen-containers.

**What players see**: the same rows as the 1 v 1's end page on every end page. On the 50 v 50 and Squads, your mode rank's emblem and bar sit above your level.

**Stills** (every key size, light and dark), branch `stills/end-b-everywhere`, folder `end-b-everywhere/`: `sheet-boss-win-*`, `sheet-tower-*`, `sheet-crowd-ranked-*` (rank faked: Paragon II +18), `sheet-squads-*` (test lobby), plus two close crops of the row.

**Checks changed** (`e2e/xp.spec.ts`; none of them guards a rule in docs/rules/eric.md):
- the XP bar's fixed height: 80 → 36 (the row), in "a counted game with a level-up", "No XP: test game.", "each other No XP line"
- the coin strip's height: compared to the XP box's (80) → to its own height (`STRIP_H`, 80), in "the coin strip under the XP box" and "No XP: test game."
- the top line: gain · name · level with the name centered → name · level · gain, in "a counted game with a level-up" and "at 320 px"
- the readout: "160 XP" → "160 / 500 XP", in "a counted game with a level-up" and "a tap anywhere but a button skips"
- Added: unit test "as the end page's rank row counts it" (`packages/app/test/ranked-leaves.test.ts`).

**Lane**: targeted (a shared screen component; `EndScreen.tsx` is a shared foundation, so CI runs every spec). Run locally and passing: xp.spec (the 6 changed tests on phone; 2 on desktop), boss-result.spec (both projects), boss-review "a boss's picture never covers the title", resign.spec "the 50 v 50's and Squads' end pages on a laptop", and the unit tests ranked-leaves and squads-reward-line.
