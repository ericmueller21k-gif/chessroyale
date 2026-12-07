## What changed

The town engine's first step (Eric, Dec 6: "i honestly care most about this town not being laggy any more"; the plan is
`notes/town-engine-plan.md` on `claude/director-notes`, PR 1). Every wall drawn in strips (a front at a slant, a side, a back, a shed's
or a hedge's) is now made by the GPU from one row of 24 numbers instead of being worked out strip by strip on the CPU. At night the
wall's cut out of the light layer is a second row. The picture is the same. `?scene=cpu` draws the old way.

- `town/scene.ts` (new, pure): the row's layout, `writeWall`, the CPU's copy of the math (`wallAt`, `wallAffine`, `stripCols`;
  render.ts's old code, moved), a side's tap box (`wallBox`), a wall's reach (`wallReach`), the rows (`SceneRows`).
- `town/scene-gl.ts` (new): the vertex shader's part (`sceneGlsl`), the rows' texture, the index list (`SceneIndex`).
- `town/paint-gl.ts`: the vertex buffer starts with 49,152 empty vertex ids (512 rows of 96 slots); a stream with a wall in it draws
  its span from the first wall to the last through an index list (its vertices in order, each wall's slots where it was drawn), built
  by block copies (`SceneIndex`); `GLCtx.wall`. About 13 draw calls a frame (9 before).
- `town/render.ts`: `drawWall` hands the wall and its cut to the scene and draws its strips only where the scene can't (a clip on); a
  side's tap box is worked out only when a tap or a test reads it (`boxesNow`); `sceneOn` (`?scene=cpu`).
- `Town.tsx`: `__townScene(cpu)`, `__townPaint().scene`.
- Scripts: `town-render-stills.mjs` gains `scene=1` (each spot's held frame by the scene and by the CPU's strips) and four spots (dusk,
  three part way round); `town-render-pass.mjs` takes `dpr=`.
- Decision: `docs/decisions/2026-12-06-town-engine-walls.md`. Area page: `docs/areas/town-square.md`, "The town engine, PR 1".

Glows, signs, roofs and upright fronts stay on the CPU (PRs 3 and 5). Player-visible changes: none.

## Same pixels

**The same frame, both ways** (`node scripts/town-render-stills.mjs out=… scene=1`: each spot's held frame drawn by the scene, then
with every wall's strips worked out on the CPU; nine spots a size, by day, at dusk, at night, in snow, and three part way round):

| Still | phone (2.1 M pixels) | computer window (0.8 M) |
|---|---|---|
| day | 5, at most 1 level | 6, at most 64 |
| dusk | 3, at most 1 | 7, at most 58 |
| night | 4, at most 1 | 7, at most 42 |
| park (a crowd) | 0 | 0 |
| snow | 86, at most 2 | 6, at most 1 |
| east at night | 64, at most 9 | 86, at most 12 |
| turn, day (35°) | 4, at most 1 | 0 |
| turn, night (62°) | 198, at most 3 | 8, at most 3 |
| turn, snow (215°) | 46, at most 2 | 17, at most 4 |

Where: single pixels and thin runs on a strip's or a wall's edge, where the edge or a texel's edge falls within float32's rounding of a
pixel's sample (the 64-level ones are single pixels inside a wall, a texel taken from its neighbor). Enlarged they look the same. The first
version computed a wall's end with the GPU's approximate division and flipped whole columns (1,286 pixels on the phone by day); working
from the wall's nearer end fixed that. Stills: `notes/assets/town-engine-walls/` (the CPU's strips | the scene | the differing pixels
marked).

**Build against build** (this branch against its base, `town-render-pass` at 776b700e, masked where two base runs agree): 0.04 to 2% of a
still differs, but `?scene=cpu` on this branch against the base differs as much. Those pixels are the wandering bots and bosses, which
walk differently from run to run. `?scene=cpu` against the base by day on the phone: 0 pixels.

## Faster

`scripts/town-render-pass.mjs device=computer dpr=2` (1360 x 948 at DPR 2), one walk of the perf route under `?report`. Base (8791)
and after (8790) taken in turn, **six pairs a row: three base first, three after first** (an earlier set always ran after second, and
parts this PR doesn't touch read 5 to 25% higher in it). Medians, ms a frame of our main thread. Snow on (December), as in the plan.

| CPU | Sky | Buildings | Our frame | Paired difference in our frame (median) | Submit (the flush) |
|---|---|---|---|---|---|
| 1x | day | 0.38 → **0.30** | 3.65 → 3.63 | −0.05 | 0.14 → 0.18 |
| 2x | day | 0.89 → **0.68** | 7.74 → 7.34 | −0.58 | 0.30 → 0.35 |
| 4x | day | 1.78 → **1.55** | 15.35 → 16.95 | +1.58 (pairs −2.6 to +3.6) | 0.62 → 0.88 |
| 1x | night | 0.87 → **0.65** | 4.41 → 4.51 | +0.19 | 0.12 → 0.16 |
| 2x | night | 1.69 → **1.31** | 8.58 → 8.30 | −0.29 | 0.26 → 0.31 |
| 4x | night | 3.48 → **2.59** | 17.40 → 17.54 | −1.01 (pairs −2.9 to +1.7) | 0.58 → 0.62 |

**What this says.** The walls' part ("buildings": walls, roofs, signs, upright fronts and their glows) falls 20 to 26% at every speed,
most at night, where each wall's cut out of the lights also left the CPU. The whole frame doesn't move beyond this container's noise:
software WebGL holds it at 3 to 5 fps, so a walk is 60 to 80 frames and a run's total swings by 1 to 3 ms at 4x, as much in parts this PR
doesn't touch (placing, props, chips). The plan estimated −2.5 ms at 4x for the walls; here the walls were a smaller share than its table
read (buildings 1.8 ms by day at 4x, not 4.2), and the flush pays a little for the index list and the rows' upload (+0.04 to +0.26 ms;
the first version, written index by index, cost more and was cut to block copies). What's left in "buildings" is roofs, signs, glows and
the upright fronts: PR 3's. Draw calls: about 13 a frame, 9 before.

Not measured here: a real GPU. The vertex shader now does each strip's math (a few dozen flops a vertex, about 60 to 300 walls a frame),
far less than the pixels it draws.

## Checks

- `npm run typecheck`: passes.
- Unit: `npx vitest run packages/app/test/town-*.test.ts packages/app/test/test-switches.test.ts`: 40 files, 510 tests pass (new:
  `town-scene.test.ts`: the shader's corners against the CPU's strips' on 400 random walls, the flags and alpha, the reach box never too
  small, the index list, the rows).
- e2e (both projects): E2E_RESULT
- `@perf` (`npx playwright test e2e/perf.spec.ts --grep "Chess Town" --project phone`): PERF_RESULT

Checks changed, old → new: none changed or removed. Added: `packages/app/test/town-scene.test.ts` (5 tests) and one test in
`e2e/town-street-render.spec.ts` ("the walls from the scene"). No guard test in `docs/rules/eric.md` touched.

Lane: targeted (the town's drawing). The PR's e2e run picks the town's specs.
