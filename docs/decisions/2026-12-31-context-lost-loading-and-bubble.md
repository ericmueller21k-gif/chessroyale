# The graphics context lost while the town loads, and a boss's bubble with its line (Dec 31)

Two bugs found while the old town renderer was taken out, both on main since the world engine took over (Dec 7).

- **The WebGL context lost while the town loads.** The engine stopped building as it was lost, so the town came up with no buildings or
  pictures, or stayed blank if the context never came back. Now it goes as a loss mid-visit does: the loading card stays up, the engine
  builds everything but the pictures, and they go on the GPU once the context is back (`Town.tsx loadTown`, `restoreTown3D`). Not back in
  5 seconds: one reload, then "The town didn't load. Please retry."
- **A boss's bubble on the street came a frame or two after its line.** The engine said the bubble was ready before it was made. Now the
  bubble and its tail are made between frames before the boss may say the line, and a bubble is let go once its line has been said.

Tests: `e2e/town-street-render.spec.ts`, "the WebGL context lost while the town loads …" (two) and "a boss's line on the street …".
Each fails on the code before.
