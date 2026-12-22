# Brief: leaving, what's left after the "Leave the dungeon?" window (Dec 22)

Branch `claude/leaving-fixes`, from main (146b9926b or later). Read `docs/areas/dungeon-tokens.md` and the decision notes of #1653 and #1672 first. Reproduce each one on main before you change anything; one that doesn't happen is
reported, not fixed.

1. **Chess Town:** while a table's "Forfeit?" is up, the back gesture asks to leave the town under it. Back should close the window on top and nothing else.
2. **A minion's fight from the maze, left before move 1:** the question says "You'll go home. Nothing goes on your record.", but there it's a loss and you go back to the maze. It should say what happens, as Santa's does since #1672
   (`exitNote`'s `fromMaze` in game.ts). App.tsx has to tell the fight it came from the maze. Check the words against what the server and the save really do, in both cases: before move 1 and after.
3. **After a reload during Santa's fight,** leaving it lands at home instead of the maze.
4. **Finding 67:** in a trade, the items each side gives have cut names at 360 x 640 ("Candy C…", "Gift-Wrap…"). Make the text smaller before making a box bigger (Eric's rule), 11 px at the least; two lines if the box already has the
   room. Every item's longest name, with its color. Picture: `layout/found/67-small-phone-360x640.webp` on `claude/layout-audit`.
5. **Two lines of docs:** `docs/areas/town-square.md` says a battle holds none of your pawn's added memory; it holds about 1 MB. `packages/app/internal/faq-content.ts` (about line 1350) says crates aren't sold for coins yet; they are, since
   Dec 13. Run `npm run handbook:internal` after it.

Other helpers are in App.tsx (claude/two-boards-xp, claude/wide-columns): keep your lines there few. `docs/rules/eric.md`: "Leaving asks first" and the guards of #1653 stay as they are.

Targeted lane. One check for each fix that fails on main, in an existing spec. PR body (at most 40 lines) to `notes/pr-body-leaving-fixes.md`, a before and after sheet to `notes/sheets/leaving-fixes.png`. One push when done, then the
full sha to me and to the layout watch (session_01JuCWRu7VBPuoGq9pCztUtj).
