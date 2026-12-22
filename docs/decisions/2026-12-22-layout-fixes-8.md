# The 1 v 1's line, Auto Chess's names, black pawns, and "Mind the…" (Dec 22, 2026)

From the layout audit (findings 70 to 72), and Eric's rule on American words.

- **The line beside your clock in a 1 v 1 (computers)** is never narrower than its longest text, at 11 px in narrow windows. The other
  side's turn reads "Their first move: 28 s", then "Their move". Phones keep the name. In narrow windows "Placement 0/5" reads "0/5", and
  at 1280 × 600 a rank drops its points, so 16-letter names stay whole.
- **Your name in Auto Chess** has the room up to your bench. A longer one gets smaller words, down to 11 px, then a second row. Nothing
  beside it moves.
- **A black pawn off the board** has the 1 v 1's light edge in Auto Chess, home, the side menu, Boss Battle's select, profiles, the Moves
  list and the 50 v 50's cut. Your pawn beside a boss battle's board is left alone: a test guarding one of Eric's rules
  (`e2e/boss-side.spec.ts`) reads its old drawing.
- **"Mind the…"** is gone from 25 lines, none longer than before. Two wait for #1681, which holds them.
