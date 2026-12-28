# Build Bramble's home, shop, crate, token and ride (item-builder lane, FULL lane: a crate has odds)

**Eric picked (Dec 28):** outside **A, the hollow honey tree**; clerk **1, the bee in the bow tie**; ride **A, on the handle like a broom**.

Read first: `notes/briefs/rules-common.md`, `notes/designs-bramble.md`, `notes/bramble-lines.md` on claude/director-notes; CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`,
`docs/rules/writing.md`; `docs/areas/town-square.md` (homes, lots, lights, the bake), `docs/areas/shop.md` ("Rides", a boss's crate in his home, boss tokens, buying one).
Model it on the newest boss home and on Birdie's (`docs/decisions/2026-11-23-birdie-home.md`; `git log --oneline origin/main -i --grep=birdie`): the same parts, no new kinds of code.

**Your branch:** `claude/bramble-house`, started from `claude/bramble-home` (the drawings, on top of `claude/bear-boss`). #1867 (bear-boss) is about to merge into main: once it has, merge main in
(never rebase). Don't touch his battle files; the battle belongs to #1867.

**Build**
1. **The tree** on its lot: Meadow Street, columns 45 to 48, row 8, door (47,7) (`scripts/boss-art/bramble-home/house-a.ts`; how it was wired for the pictures: `wire-for-stills.mjs`). Day and night
   light as drawn. Shown only where other admins-first homes are. Its name and sign as the other homes have theirs. Take Bramble's exception out of `town-bake.test.ts`. Baked like every home, so nothing paints while a player walks.
2. **The room**, from `room.ts`: keep the layout, counter, shelves, table and stools as Eric saw them, but he picked the tree and this was drawn as the jar's inside: make the **walls the inside of a
   hollow tree** (wood grain, a knot or two, round windows like the tree's own, honeycomb only in patches, a round door out). Bramble at the table is the challenge spot; his line there: "Sit down, friend. Sorry about the sticky chair."
3. **The bee** as clerk behind the counter, with a small idle. A few short lines in plain American English, one sentence each, as the other clerks have.
4. **Bramble's Boss Crate** (drawn in `things.ts`): the same tiers, odds rules and price as every other boss crate, his ride the only Mythic. No odds or price of your own. Admins first like the other
   admins-first crates; his **token** (drawn too) drops only once he's open to players, as theirs do.
5. **The ride, "Honey Wand"**: `honeyWandBroom` in `components/rides/honey-wand.tsx`; delete the seat version. Measured and scaled as the others (`scripts/measure-rides.ts`), a sound from what exists. It must look
   right moving left, right, up and down in the town, on every pawn size, and in the locker and crate opening.
6. Figures and letters sharp, never blurry; nothing drawn into the page's edge; no shadow under figures beside a board.

**Prove:** typecheck; the unit tests of what you touch, and all of `packages/app/test`; the e2e specs for the town home, the shop and the crate (phone and computer). One focused check for his home in an existing spec
rather than a new file. New files placed in `e2e/areas.json`. A new server address, if any, needs a row in `packages/server/test/permissions-table.ts`.
Stills on `stills/bramble-house` (never on your branch): the tree in the town, the room, the bee's shop card with the crate, the ride moving in all four directions; phone and whole computer page, at twice the size;
and a key-size sheet for each new screen. Look at every one yourself.
Area pages, one decision note (250 words at most), a PR body of 40 lines at most in `notes/pr-body-bramble-house.md` on director-notes. Push work in progress at each real step. No PR: message the director with the sha,
what you checked, and anything not checked. Expect about 3 hours.
