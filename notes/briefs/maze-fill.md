# Brief: the token maze's forest, cheap to draw (Dec 18)

Eric, Dec 18, after the forest (#1544) merged: "the code should be like 1 or 2 trees that just literally reuses the pixels for those trees on
all these spots ... the ones that aren't even near the path ... they don't even need to be real things ... just drawn in ... this should be
very small size wise ... we need to have something in place to test these things ... if somehow it's rendering all these trees as separate
things, that's just going to be horrendous on performance."

## What the director measured (main 3d245bff, phone 390x844, Chromium's software GPU)
- The trees already reuse 5 pictures on one small atlas page (art.ts); the world is batched: 8 draw calls a frame, ~9,000 triangles
  (before the forest: 6 calls, ~8,300). Geometry and memory are not the problem.
- The cost is pixel fill (overdraw): tall alpha-tested spruces layered rows deep over most of the screen. Frame rate at DPR 2: before the
  forest 19 fps, now 6.7 fps; the forest at DPR 1: 20 fps. Same triangles, 4x the pixels, 3x slower: it's fill-bound.
- The existing @perf "token maze on a slow phone" measures only our CPU part a frame, so it passed. Nothing guards the GPU's fill.

## The job (Opus, effort high: drawing and rendering)
1. **A guard that fails when the forest gets expensive.** One deterministic number CI can check without a real GPU: the forest's
   overdraw, meaning the on-screen area of every tree quad the camera draws, summed, divided by the screen's area, at the standard views
   (the start, the queen picked, the first room) on the phone and the desktop key sizes. Expose it through a test hook (like
   `__dungeonFrames`), add one focused check to e2e/dungeon-tokens.spec.ts with a budget set from what you reach (state the old number).
   Also add to the @perf maze test the frame rate at DPR 2 against the same maze with no trees (a ratio, so the runner's speed cancels out).
2. **Cut the fill, keep the look Eric approved.** Simplest first:
   - Trees far from the path become a painted backdrop: one forest band drawn once into an image (from the same spruce art) and shown as
     a few flat opaque quads behind the near rows, or the sky's picture, instead of rows of separate sprites. Real sprites only within
     1 to 2 tiles of a path (the ones that must stand in front of or beside tiles).
   - Check whether the sprite shader's `discard` (alpha-test) turns off the GPU's early depth rejection for the trees; if so, draw the
     solid middle of each crown and the trunk as opaque geometry, or otherwise make hidden pixels cheap. Measure, don't guess.
   - Keep `DUNGEON_TOKENS.woods` and the spruce heights as the knobs; the town and world/engine.ts shared paths stay unchanged unless a
     change there is small and measured (say so).
   Target: within about 20% of the pre-forest frame rate at DPR 2 in the software GPU (pre-forest 19 fps), and the same look in stills.
3. Stills: before/after at the phone and desktop sizes plus the key-sizes sheet, on a separate branch `claude/maze-fill-stills`
   (check.yml refuses images under docs/ on the PR branch). Send them in the report.

## Rules
Targeted lane (drawing, screens). Branch `claude/maze-fill`. `node scripts/impact.mjs` first and `--diff` before pushing. Run
e2e/dungeon-tokens.spec.ts and the maze @perf locally (under `flock /tmp/e2e.lock`), typecheck, the dungeon-tokens unit tests. Decision note
`docs/decisions/2026-12-18-maze-fill.md` (about five lines, Eric's words), area page docs/areas/dungeon-tokens.md updated. American English.
Push at each real step; don't open a PR; report with send_message to the director with the numbers (overdraw before/after, fps before/after,
calls, triangles), the stills' branch and a PR body (what changed, player-visible, checks changed old -> new). Commit messages end only with
the `Claude-Session:` line. Never force-push. Never print env vars or read auth files. Aim for about an hour.
