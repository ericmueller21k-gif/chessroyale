# Two boards: the last three differences from a normal fight (Dec 22, 2026)

Eric, Dec 22: "The only difference should be 2 boards than our normal goddamn code." The layout check of #1658 found three things left:

- **The Last Stand's line** ("?? Blunder: Nbxd7+ · Your chances 53% → 50%") lost its end under a board at 1536 x 730 and 900 x 700, and in a normal
  fight at 900 x 700. Eric's rule is smaller text over bigger boxes: it's drawn at 11 px where the box is short, then says "Chances", then drops
  its "??". The box decides (container queries), so a normal fight and the pair follow one rule, and phones gain from it too.
- **The God King's menu on a computer** was half a normal fight's size. It's now the same size in the same window, and may lie over a board while open.
- **A minion's line as he attacks the God King**, on a phone or a tablet upright, was over the two of them on the board's lower half. That line
  now stands by the board's upper half. Its place belongs to the line, so it never moves while it's up.

Left alone: "Move 1" at 900 x 700 meets only the test page's Ginger. The maze's pair, Cocoa and Nutmeg, both have room.
