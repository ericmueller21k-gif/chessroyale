# The 1 v 1's line, Auto Chess's names, black pawns, and "Mind the…" (Dec 22, 2026)

From the layout audit (findings 70 to 72), and Eric's rule on American words.

- **The line beside your clock in a 1 v 1 (computers)** is never narrower than its longest text, at 11 px in narrow windows. The other
  side's turn reads "Their first move: 28 s", then "Their move". Phones keep the name. In narrow windows "Placement 0/5" reads "0/5", and
  at 1280 × 600 a rank drops its points, so 16-letter names stay whole.
- **Your name in Auto Chess** has the room up to your bench. A longer one shrinks to 11 px, then takes two rows.
- **A black pawn off the board** has a thin light edge in dark mode only: 1.5 px in Auto Chess, home, Boss Battle's select and profiles;
  thinner in the side menu, the Moves list and the 50 v 50's cut, where 1.5 px made the black team look cream. Yours beside a boss
  battle's board waits for Eric: `e2e/boss-side.spec.ts`, a guard, reads it.
- **"Mind the…"** is gone from 25 lines, none longer than before. Two wait for #1681, which holds them.
