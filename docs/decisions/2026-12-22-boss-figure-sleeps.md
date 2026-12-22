# The boss's figure sleeps between his pictures

A tap in a boss battle took two to three times as long to show as one on two boards. The boss's figure asked for every frame, for a picture
that changes about 8 times a second, and that kept the browser a frame or more behind.

- **The call:** at rest he sleeps until his next picture, as the God King does. While anything plays he looks every frame, as before. What
  changes his picture wakes him (`wakeFigure`), and every render looks again.
- **One figure:** only the one that shows is mounted. The hidden one ran a loop of its own. It follows the CSS's own query
  (`COMPUTER_LAYOUT`).
- **The Hidden Boss's draining heart** moves in 96 steps, about a screen pixel each, instead of being laid out 60 times a second.
- **Guard:** `e2e/boss-character.spec.ts`: a run started while he rests shows within 100 ms.
