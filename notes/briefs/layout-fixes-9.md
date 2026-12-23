# Layout fixes 9: phones' names in a 1 v 1, Puddles's bar, Babur's board (Dec 23)

Branch `claude/layout-fixes-9` from main. Read `notes/briefs/rules-common.md`, the 1 v 1's and bosses' area pages, `docs/rules/eric.md`, and run `node scripts/impact.mjs` on the files you
plan to change. Causes and pictures: `layout/AUDIT.md` on `claude/layout-audit`, findings 73, 74, 75. Reproduce each first, with a check that fails on main.

1. **74, 1 v 1 on the three phones:** a 16-letter name is cut once ranks and points show ("Maximi…" at 390 px beside "Transcendent – 2200"). The name comes first: what #1685 did on a computer
   (the rank gives up its points where there's no room, then the name takes smaller text, 11 px at the least, by `useFitLines`) is what to reuse. Your row and theirs, both colors, before and during the match,
   light and dark, 360 to 430 px. Nothing gets taller or moves; the clock stays whole. If the longest rank and 16 wide letters can't both fit, say what's left cut and where.
2. **75, Puddles the Gardener on the three phones:** the box with his words covers the bottom half of "Seeds 7" in his bar while he talks. A bubble may cover the figure or the board's edge, never a number or a word. Look at
   how the other bosses' bars leave room for theirs, and check every boss with a count or a meter in his bar for the same thing, one and three bosses. The bar and the board keep their size.
3. **73, Babur in a tower party, about 1100x800:** `board-size.css`, `.screen.game:has(> .boss-dock):has(.tg-pump-slot.tg-tall)` wins over the `.under-board` rule that leaves room for the row below, so the crowd's list shows one of four and
   the chat no whole line. His board gets the size every other boss's has there. #1679 (`claude/wide-columns`) changes the columns from 1100 px: write yours so both merge cleanly and hold with it in (check with `git merge-tree`, and look at it merged).

Eric's words on text and boxes: "why make boxes bigger instead of just making text smaller?" Lane: targeted. #1681 and #1679 also change `styles.css`: keep edits small and in place. One e2e check per finding, in existing specs.
A sheet at every key size and Eric's laptop (1536x730) for each, on `stills/layout-fixes-9`, with `pr-body.md` (at most 30 lines). A note of at most 200 words, the area pages.
Hand back: the sha, the title, what you left out. Don't open the PR.
