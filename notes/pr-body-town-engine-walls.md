## What changed

The town engine's first step (Eric, Dec 6: "i honestly care most about this town not being laggy any more"; the plan is
`notes/town-engine-plan.md` on `claude/director-notes`, PR 1). Every wall drawn in strips (a front at a slant, a side, a back, a shed's
or a hedge's) is now made by the GPU from one row of 24 numbers instead of being worked out strip by strip on the CPU. At night the
wall's cut out of the light layer is a second row. The picture is the same. `?scene=cpu` draws the old way.

- `town/scene.ts` (new, pure): the row's layout, `writeWall`, the CPU's copy of the math (`wallAt`, `wallAffine`, `stripCols`;
  render.ts's old code, moved), a side's tap box (`wallBox`), a wall's reach (`wallReach`), the rows (`SceneRows`).
- `town/scene-gl.ts` (new): the vertex shader's part (`sceneGlsl`), the rows' texture, the index list (`sceneIndices`).
- `town/paint-gl.ts`: the vertex buffer starts with 49,152 empty vertex ids (512 rows of 96 slots); a stream with a wall in it draws
  through an index list (its vertices in order, each wall's slots where it was drawn); `GLCtx.wall`. Still about 9 draw calls a frame.
- `town/render.ts`: `drawWall` hands the wall and its cut to the scene and draws its strips only where the scene can't (a clip on); a
  side's tap box is worked out only when a tap or a test reads it (`boxesNow`); `sceneOn` (`?scene=cpu`).
- `Town.tsx`: `__townScene(cpu)`, `__townPaint().scene`.
- Scripts: `town-render-stills.mjs` gains `scene=1` (each spot's held frame by the scene and by the CPU's strips) and four spots (dusk,
  three part way round); `town-render-pass.mjs` takes `dpr=`.
- Decision: `docs/decisions/2026-12-06-town-engine-walls.md`. Area page: `docs/areas/town-square.md`, "The town engine, PR 1".

Glows, signs, roofs and upright fronts stay on the CPU (PRs 3 and 5). Player-visible changes: none.

## Same pixels

BEFORE_AFTER_STILLS

## Faster

BEFORE_AFTER_TABLE

## Checks

CHECKS

Checks changed, old → new: none changed or removed. Added: `packages/app/test/town-scene.test.ts` (5 tests) and one test in
`e2e/town-street-render.spec.ts` ("the walls from the scene"). No guard test in `docs/rules/eric.md` touched.

Lane: targeted (the town's drawing). The PR's e2e run picks the town's specs.
