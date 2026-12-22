# A boss battle's three columns start where the board keeps its size (Dec 22, 2026)

Finding 24 of the layout audit: as a window reached 1100 px, a raid's board went from 536 to 320 px (Boss alone's from 600 to 424).

- **The rule.** Three columns start as soon as they leave the board as big as two columns do (`packages/app/src/wide-columns.ts`).
  They start sooner in a short window, but never before the chat has two whole lines.
- **The boss keeps his size.** From 1100 px up a raid's boss is 96 x 120 px beside two columns, as beside three (Eric, Dec 4: a figure keeps its
  size). The battle moves right for his widest frame.
- **The side menu** has icons only until the three columns, so its labels don't come and go as a window widens.
- **What changes at common sizes.** A raid at 1280 x 800 has two columns and a bigger board: 504 to 536 with bots, 528 online.
- **Left alone.** The 50 v 50 drops too (624 to 320 px at 800 tall). Eric approved its frame on Nov 26.
- **Eric's call.** His column rule (Nov 25, `docs/rules/eric.md`) covers every computer game screen. A boss battle now leaves it from 1100 px to
  the switch: an online raid's scoreboard and chat are under the board, with fewer rows and columns (7 rows to 4 at 1280 x 800).
