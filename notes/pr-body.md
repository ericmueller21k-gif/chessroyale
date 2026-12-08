World engine: neon's audit handled (merges into the world-engine PR, which carries `full-e2e`). Decision: `docs/decisions/2026-12-07-world-engine-audit.md`; town page's world engine section updated. Section 6 (pixel changes) and #4/`hookAt` not done, per the brief.

**Fixed, each verified**
- #1 taps: a building is found on its own drawn outline (each box's footprint crossed by the tap's column, up to its block's real top). The audit's march down the screen still missed the Colosseum: the curved ground draws a far foot on a nearer row. A figure behind a building isn't tapped (building wins unless the figure is nearer or within 0.35 of its front). Labels' `hidden` walks the ground to the camera instead. New e2e test (fails with the old gating, checked).
- #2 figure tie-break 0.5 to 0.02 squares; `toClip` held at the near plane. #3 batches grow by doubling up to 16,383 quads (unit test).
- #5 `forget` disposes the material; kept things a `Set`; outfits, rides (`watchRiderDrops`), tags and your old outfit let go on leave/change. #6 context listeners removed, `disposed` guard (draw, refill), `forceContextLoss` at the end of dispose; draw is a no-op while lost. The 2D canvas backing store is moot since Dec 7 (the engine draws on `cv`). Leak e2e: shop in/out 10 times, `renderer.info` counts equal from visit 2 on.
- #7 sprites and lights chunked at 4x the block chunk; signs/tables culled by box; a light past fog + its largest span moves off screen whole (span from the meshes, unit-tested to never half-move a quad); clear and past-fog glow/halo pixels discarded; `gone()` before the texture read.
- #8 partial uploads (batches, moving fronts, `sprites().put`); tables write only moved pieces (unit test). #9 `powerPreference` dropped. #10 `setFog` on zoom; `easeLight` allocation-free with lit/shade/haze in its end test.
- #11 pool texel point in the vertex shader; the ground skips the height fade. #12 atlas shelf packing with a GPU-limit check (unit test); the bar moves during the engine's load.
- Section 4: `glideAt` t <= 0; `Turn.aim` spends a handed speed; `boxBlock` takes `art`; clock holds at "99:59" (unit tests).

**Perf** (`scripts/town-render-pass.mjs`, night, looks on, 3D default, 3 runs; last frame's draws/triangles):
| | our code ms | mean frame ms | draws | triangles |
|---|---|---|---|---|
| phone before | 6.41 | 91.9 | 47 | 44,659 |
| phone after | 5.16 | 76.9 | 53 | 41,629 |
| computer before | 2.91 | 69.7 | 49 | 44,659 |
| computer after | 2.39 | 60.9 | 54 | 41,627 |
Chunks of 2x halved triangles (23k) but drew 67-74; 4x chosen. `@perf` busy town (55 others): labels 2.0-2.2 to 1.1-1.5 ms a frame.

**Checks changed:** world-engine.test "sprites are one mesh for the whole world" to "one mesh a chunk four times the blocks'"; "the atlas stacks every page" to shelves (no overlap in x and y, a narrow page beside another). Added: glow span, batches grow, glide/turn guards (world-engine.test); tables' writes, clock cap (town-table-games.test); e2e "the world engine's taps", "the world engine lets go of what it made" (town-street-render.spec). None removed.
**Red on the base branch too (old-renderer checks, the default helper's lane):** town-street "Alfil's Pyramid" (`boxDraws` foot), "default zoom step" desktop (sky along the top); the six Chess Town `@perf` specs (baked files open, old atlas). Sheet: `notes/assets/world-engine-audit/key-sizes-night.png`.

**Follow-ups:** soft pass only for props with soft pixels (needs every prop's pixels read at load); the shared label atlas (one draw for all labels); in 3D the old renderer still loads, pumps and keeps its baked pages decoded for the visit (goes with it Dec 14).
**Section 5, first:** move picking into `world/` (on `WorldData.blocks`, with this outline test), then depth-tested ground in place of the stencil, then `Uint32` indices for decals/sprites. Chunked lightmaps and dynamic lights later.
