# A boss battle's three columns start where the board keeps its size (Dec 22, 2026)

Finding 24 of the layout audit: as a window reached 1100 px, a raid's board went from 536 to 320 px (Boss alone's from 600 to 424) and the raid's
chat row left the space under it empty.

- **The rule.** Three columns start as soon as they leave the board as big as two columns do. The board now never shrinks as the window widens.
- **Why it isn't one width.** A short window's two-column board is smaller, so three columns are right sooner there. A flat 1320 px would have
  shrunk an online raid's board at 1280 x 680 from 504 to 408 px.
- **What decides.** The window's size and the kind of match (`packages/app/src/wide-columns.ts`), never anything on the page. A player who turns
  chat off keeps the same columns.
- **What changes at common sizes.** A raid at 1280 x 800 has two columns and a bigger board (504 to 536 with bots, 528 online). Boss alone and a
  tower floor keep their boards there and take the two-column layout only up to 1275 px.
- **Left alone.** The 50 v 50 drops the same way (624 to 320 px at 800 tall). Its frame at 1280 x 800 is one Eric approved on Nov 26, so changing it is his call.
