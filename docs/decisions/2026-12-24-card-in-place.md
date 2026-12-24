# A room's card is in its place as it shows (Dec 24, 2026)

- **What was wrong:** `tutorial-still.spec` passed only on its retry on main: at the Battle Tower tutorial's step "stop" the narrator's box jumped
  from 288, 456 to 822, 508. A room (`ShopRoom.tsx`) put a card in its place on the next frame it drew, so on a slow device the narrator
  could read it where the last card had stood.
- **What changed:** the card is put in its place in the layout effect that shows it. The next frame still measures it afresh, so where it comes to
  rest is as before. Every card in every room gets this, so none is drawn for a frame in the wrong spot.
- **Not done:** a longer wait before he talks. It would hide the fault and slow every step.
- **Checks:** none changed. `tutorial-still.spec` guards it.
