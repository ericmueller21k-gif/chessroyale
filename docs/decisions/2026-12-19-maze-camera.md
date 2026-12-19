# The token maze's camera stays on your pawn, and the trees keep off the path near you (Dec 19, 2026)

Eric, on his phone at the bend onto the ice: "How am I supposed to see what's going on here? ... I can barely see where I'm going now."
And with his pawn half under the tray while the camera looked up at the queen's tiles: "Why shouldn't we just make it so that you're always
like centered? So even when you move one tile, the screen moves one tile."

- **The camera:** on your pawn every frame (no easing; `TokenWorld.frame` and its framing of a token's tiles are gone), the pawn in the
  middle across and `DUNGEON_TOKENS.youAt` (0.72) of the way down in every box (`world.ts` `viewOf`: the picture moved by the view's
  `oy`, worked out as the box changes). 0.72: low, so most of the screen is the way ahead, as on main's phones (0.74), and a row behind
  you still shows above the tray.
- **The trees (the call):** the covering came mostly from tall trees one or two rows behind you or beside a corridor, seen at an angle:
  rules about a tree's own column (`treeOf`) can't see that. So the world, as it's made, checks from every tile you can stand on, through
  a phone's, a computer's and an in-between camera, and steps a tree down a size (tall, middling, low, small pine, drift) until it covers
  no path tile within 3 of you (`clearNear`). No per-frame fade: nothing runs a frame. 18 of 287 tall spruces step down; about 7 ms once.
  Drifts and candy canes are left as they are. A unit test (`dungeon-camera.test.ts`) holds it in every key size.
- **After a fight (Eric, Dec 19: "after playing the minion, it broke the camera", and Start over didn't help):** the cause was a ref,
  `cam.current`, given a new object on a fight's result and on Start over while the scene kept drawing the old one, frozen where the fight
  began. The ref is gone: the scene's focus is written from your pawn each frame. The e2e checks where your pawn is drawn before the
  fight, back from it, after a step and after Start over (main: 118 px off on the way back).
