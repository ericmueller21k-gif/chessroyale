# Two boards: the last differences from a normal fight (Dec 22, 2026)

Eric, Dec 22: "The only difference should be 2 boards than our normal goddamn code." What was left after #1658:

- **The Last Stand's lines** lost their ends under a board at 1536 x 730 and 900 x 700, and in a normal fight there and on phones. They follow the
  one rule every line in that box has (`DockWords.tsx`): fewer words, then 11 px letters. The move and the percentages are never dropped. A normal
  fight and the pair follow the same rule, and the pair's narrow box on a phone shows both lines.
- **The God King's menu on a computer** was half a normal fight's size. It's now the same size in the same window, and may lie over a board while open.
- **A minion's line as he attacks the God King**, on a phone or a tablet upright, covered the two of them. For an attack below the board's top three
  rows it now stands at the board's top. It never moves while it's up.
- **The match could slide** up to 18 px inside its own screen when something brought a button into view, since the figures' clear edges reach past
  the window. Its screen now clips instead of hiding, so nothing can scroll it.

Left alone: "Move 1" at 900 x 700 meets only the test page's Ginger. The maze's pair, Cocoa and Nutmeg, both have room.
