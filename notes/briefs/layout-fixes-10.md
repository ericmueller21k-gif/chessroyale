# Layout fixes 10: your pawn behind the doors, boss names on the tower's phones (Dec 23)

Branch `claude/layout-fixes-10` from main. Read `notes/briefs/rules-common.md`, docs/areas/town-square.md (the rooms), battle-tower.md, `docs/rules/eric.md`; `node scripts/impact.mjs` on the files you plan to change. Causes and pictures: `layout/AUDIT.md` on `claude/layout-audit`, findings 79 to 82. Reproduce each first, with a check that fails on main.

1. **79:** walking into seven bosses' houses (Big Boy, Alfil, Smudgy, Puddles, Wrangler, Folio, Babur) your pawn arrives behind the door and only its name shows until you walk away. Likely cause: `seeThrough` in `town/feel.ts` only applies in cave-shaped rooms; Jefferson's door already goes see-through for this. Use that same way for **every** room's door, by one rule, so a new house has it from the start. Look at every house in the town (Timber's, Dash's, Chandy's, Birdie's, Jefferson's and Don Dough's too, which the watch hadn't reached), at every key size and 1536 x 730. The door must not flicker as you come and go, and the first frame you're seen in already shows you.
2. **80:** Battle Tower floors with two or three bosses, on the three phones: "Boingo the Clown", "Chub & Chirp", "Moo & Moon" and "Don Dough" are cut beside "60 moves left". Smaller text before a bigger box (Eric), 11 px at the least; how finding 28 was fixed is the model. Every boss's name, two and three bosses, moves left at two digits.
3. **82:** 1 v 1 while it looks for an opponent: the rank's badge covers the right side of your pawn's crown on the small phone, tablet across, small window and both laptops (the pawns shrink in short windows since Dec 22, the badge doesn't: `styles.css` near 25052 and 24722). The badge follows the pawn's size. Look at the moment an opponent is found too, for both pawns.
4. **81:** 1 v 1's end page in dark: "Item scoresheets >" is almost white on the cream Quests box at every size (`scoresheets.css:186`, `color: inherit`). Only admins see it for now. Readable in light and dark.

(79 is also seen at Dash's Kicks and Birdie's Station; Timber's, Chandy's and Don Dough's are fine; Jefferson's not looked at.)

Lane: targeted. One e2e check per finding in existing specs, a sheet per finding on `stills/layout-fixes-10` with `pr-body.md` (at most 30 lines), a note of at most 150 words. `claude/tutorial-town`, `claude/tutorial-tower` and `claude/layout-fixes-9` work near these files: small edits, in place.
Hand back: the sha, the title, what you left out. Don't open the PR.
