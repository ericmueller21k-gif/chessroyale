# The token maze's camera stays on your pawn, and the trees keep off the path near you (Dec 19, 2026)

Eric: "Why shouldn't we just make it so that you're always like centered? So even when you move one tile, the screen moves one tile."
And: "after playing the minion, it broke the camera."

- **The camera** sits on your pawn every frame, centered across and `DUNGEON_TOKENS.youAt` (0.72) down in every box (`world.ts` `viewOf`).
  0.72 keeps most of the screen for the way ahead, as main's phones had (0.74), with a row behind you above the tray.
- **The trees (the call):** tall trees beside a corridor, seen at an angle, covered the path; `treeOf`'s column rule can't see that. So
  as the world is made, `clearNear` steps a tree down a size until it covers no path tile within 3 of anywhere you can stand. It runs
  once, at load, never per frame.
- **After a fight:** a ref (`cam.current`) got a new object on a fight's result and on Start over while the scene kept drawing the old
  one. The ref is gone; the scene's focus is written from your pawn each frame.
