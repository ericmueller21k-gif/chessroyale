Two boards: the last differences from a normal fight

Follow-up to #1658. Eric, Dec 22: "The only difference should be 2 boards than our normal goddamn code."

**What players see**
- The Last Stand's lines are whole, in the pair and in a normal fight, phones too. Smaller text (11 px) where the box is short, then shorter words: "?? Blunder: a3 · Chances 53% → 50%", "Blunder: a3 · Chances 53→50%", and on a small phone "?? a3 · Odds 53→50%". "a3 is taken back" becomes "a3 undone"; a small phone shows "He takes the blow!" alone.
- The God King's menu on a computer is the size a normal fight has it in the same window (it was half). It may lie over a board while open.
- On a phone or a tablet upright, a minion's line as it attacks the God King below the board's top three rows stands at the board's top, clear of the two of them. It keeps its place for the whole line.
- Nothing can slide the match inside its screen any more. Bringing a button into view could move it up to 18 px.

**Not changed**
- "Move 1" over a name at 900 x 700 happens only with the test page's Ginger. Cocoa and Nutmeg both have room.
- A normal fight's figures at 1536 x 730 are 1.40x or 1.45x, depending on the window's size before. The pair is always 1.45x.

**Changed checks** (`e2e/two-boards.spec.ts`, old → new)
- Key sizes: the eight → and 1536 x 730, where the figures may be one size step (4%) off a normal fight's; the eight keep 3%.
- God King's menu: whole inside the window → and as wide as a normal fight's.
- Last Stand: only the attacker's figure hides → and his line is clear of the two figures. The phone project runs it at 768 x 1024.
- New: the Last Stand's longest lines whole and at least 11 px, in a normal fight at every size and in the pair on computers; a minion's line never over a figure's box for a blunder on the fifth rank, on both boards at 360, 390, 430 and 768 x 1024, in every frame it's up; the match can't be scrolled inside its screen.

**Tests run**: typecheck; app unit tests; all of `two-boards.spec.ts`; the Last Stand and menu tests of `formats`, `boss-side` and `king-attack`. The menu, computer line, tablet bubble and fifth-rank checks fail on the old code. The Last Stand was also played in a normal fight at 360, 390, 430 and 900 px: no line cut.

**Sheets** (every key size and 1536 x 730): `follow-up-menu.png`, `follow-up-words.png`, `follow-up-attack.png` on branch `stills/two-boards`.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuR2NVNvxAKd31csJs
