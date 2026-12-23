# Layout fixes 11: teammates' name tags cover each other in the Squads final (Dec 23)

Branch `claude/layout-fixes-11` from main. Read `notes/briefs/rules-common.md`, docs/areas/squads.md ("The final"), `docs/rules/eric.md`; run
`node scripts/impact.mjs` on the files you plan to change. Finding 93 in `layout/AUDIT.md` on `claude/layout-audit` (if it isn't there yet, it's below).

**93, on main today:** in the Squads final, each teammate's pick has a tag with their name where the move lands (`PickTags`,
`packages/app/src/components/SquadsBlocks.tsx`; `.sq-pick-tag` in `styles.css`).
1. Two different moves to the same square put both tags in the same spot: "You" on top of "Coffeehou…" at 390 x 844, "Dee" on "Opal" at 360 x 640.
2. Long tags on nearby squares overlap on phones: "Pawnstar" covers the "You" of "You · Ray · Bea", at 360 x 640 most of that tag.

Reproduce both first, with one check that fails on main.

**What it must do**
- Every name can be read, at every key size and at 320 x 568: up to five teammates, 16-character names, all on one square, on neighboring squares,
  and on the edge files, from both sides of the board.
- Tags stay on the board's area, never cover a button, a clock or the panel, and don't jump around as another teammate's pick comes in more than they must.
- Your own is still marked as yours. A tag doesn't hide the piece or square you're about to tap more than today's does, and never takes a tap.
- Smaller text before bigger boxes (Eric), pixel font never under 8 px, other text not under 11 px.
- The simplest way that does it (Eric: simple beats flashy). A thought, not an order: one tag per landing square with all its names, and one small pure
  function that puts tags apart by their squares, with unit tests, no measuring on every frame.
- Look for the same fault where else names sit on a board: the reveal's ghosts with their voters' names, Pairs' reveal, 50 v 50's ghosts. Tell me what you find; fix it here
  only if it is the same function.

Lane: targeted. One e2e check in the Squads final's existing spec, unit tests for the function, one sheet (before and after, nine sizes, light; two sizes dark) on
`stills/layout-fixes-11`, `notes/pr-body-layout-fixes-11.md` on claude/director-notes with a "# title" line (at most 30 lines), a decision note of at most 150 words, docs/areas/squads.md
true. `claude/tutorial-squads` works near these files: small edits, in place.
Hand back: the sha, the title, what you left out. Don't open the PR.
