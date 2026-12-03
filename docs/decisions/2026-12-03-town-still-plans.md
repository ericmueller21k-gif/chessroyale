# The town keeps its boxes' plans while the camera stands still (Dec 3, 2026)

Eric, Dec 3, on the performance hunt: "where things can be refactored to be optimized for performance without suffering on quality."

- **What changed:** `render.ts planBoxes` works out each building's plan (where its walls, back and roof fall on screen) only when
  something it reads has changed: the view's numbers, the camera's focus, the near cut or the sight lines (`planInputsSame`, a key of
  26 numbers). The boxes, their art and the grid are made once, so with the same inputs the plans come out the same, and the frame keeps
  last frame's. At rest the camera stands exactly still once its spring settles, so every frame at rest skips it.
- **Gain:** the plans were the largest single part of the town's frame at rest, 2.6 ms of a phone's frame with the CPU slowed 4x
  (notes/perf-town.md on claude/director-notes). Walking is unchanged: the camera moves every frame and the plans are worked out as before.
- **Quality:** the same pixels by construction. A scratch build that always planned fresh and compared each fresh plan with the kept one
  whenever the key said nothing changed found no difference (numbers in the PR).
- **Guard:** `__townGrid()` reports the frames drawn and how many planned; `e2e/town-street-render.spec.ts` "only what's near" checks that
  none plans again over half a second at rest, and its `missed` check still covers what the kept plans must reach.
