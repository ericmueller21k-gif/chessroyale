# A room's card is in its place as it shows (Dec 24, 2026)

- **What was wrong:** `tutorial-still.spec` passed only on its retry on main: at the Battle Tower tutorial's step "stop" the narrator's box jumped
  from 288, 456 to 822, 508. A room (`ShopRoom.tsx`) put a card in its place on the next frame it drew, so on a slow device the narrator
  could read it where the last card had stood.
- **What changed:** the card is put in its place in the layout effect that shows it. The next frame still measures it afresh, so where it comes to
  rest is as before. Every card in every room gets this, so none is drawn for a frame in the wrong spot.
- **Not done:** a longer wait before he talks. It would hide the fault and slow every step.
- **Checks:** none changed. `tutorial-still.spec` guards it.

## The story

In the Battle Tower's tutorial the clerk's card opens and the narrator picks his place beside its Continue button. The room put a new card in its
place on the next frame it drew, so until then the card stood in the corner, where the last one had been. The tutorial starts his line from an
effect, and Preact runs effects after 35 ms when no frame comes. On a slow machine he chose his place by the card in the corner, then jumped
across the screen. The walk through the tutorial failed on main and passed on its retry. The fault was older than the pull request it showed up after.
