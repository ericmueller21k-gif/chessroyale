# A boss battle's three columns start where the board keeps its size (Dec 22, 2026)

Finding 24 of the layout audit: as a window reached 1100 px, a raid's board went from 536 to 320 px (Boss alone's from 600 to 424) and the raid's
chat went.

- **The rule.** Three columns start as soon as they leave the board as big as two columns do.
- **Why it isn't one width.** A short window's two-column board is smaller, so three columns are right sooner there. A flat 1320 px would
  shrink an online raid's board at 1280 x 680 from 504 to 408 px.
- **The boss keeps his size.** From 1100 px up a raid's boss is 96 x 120 px beside two columns, as beside three (Eric, Dec 4: a figure keeps its size
  against the others). The battle moves right for his widest frame, so he never stands over the side menu. Its labels wait until everything fits.
- **What decides.** The window's size and the kind of match (`packages/app/src/wide-columns.ts`), never anything on the page.
- **What changes at common sizes.** A raid at 1280 x 800 has two columns and a bigger board (504 to 536 with bots, 528 online). Boss alone and a
  tower floor keep their boards there.
- **Left alone.** The 50 v 50 drops the same way (624 to 320 px at 800 tall). Its frame at 1280 x 800 is one Eric approved on Nov 26: his call.
