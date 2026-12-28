# Bramble's honey meter (Dec 28, 2026)

Eric, Dec 28: "let's add a meter under his bar that's like a 1 minute thing that gradually builds up for when he actually does the
bubble blowing… let's just stay consistent, make it a meter… the same color that his honey is".

- **What changed:** a second bar under the rage meter, its size on a phone and a computer, that fills with honey yellow over the minute to
  his next bubble. It empties as he dips his wand and starts again.
- **Calls made:** it stays full while a bubble that's due can't come yet: honey on the board, or the last bubble still beside him.
  His words use the shorter box the other bosses with a second meter have, so they end under it. His waiting bubble keeps its place beside him. On a computer the bar is 61 px tall, as
  Chandy's and Puddles' are. No meter on a tower floor led by another boss, where he blows none.
- **His bubble's test** (`e2e/bramble.spec.ts`; it needed a retry on main on Dec 28) wanted the flight's first frame drawn in your turn. The
  screen can show it a frame before (36 to 74 ms measured): your turn must now be on within the flight's first quarter (275 ms).
