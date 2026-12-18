# Squads' frame from 1100 px, its standings' column only where it fits (Dec 18)

PR #1491 kept Squads' old layout up to 1334 px at 800 tall; at 1280 × 800 it broke Eric's column rule (gaps 55 and 69 px, tops 136, 160 and 239).

- **The call:** the frame from 1100 px as before #1491 (the tiny boards and panel beside the board on its two lines), and the standings'
  column only where the frame's board is the height's with it (`SQ_SIDE`: the width at least the height plus 684 px). Narrower, no left
  column: the strip goes in the column, and the menu, board, column and window edge share one gap. The board never steps down and is
  bigger: 608, 704, 672 and 808 px at 1100 × 700, 1280 × 800, 1366 × 768 and 1440 × 900 (were 448, 544, 584 and 664 for a Relay).
- Eric's laptop (1536 × 730) and 1920 × 1080 keep the standings' column. A tablet on its side matches the 1366 × 768 laptop.
- Under 1100 px (900 × 700) Squads keeps its old layout, as the 50 v 50 does there.
