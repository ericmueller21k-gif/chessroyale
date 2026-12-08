Title: The world engine draws everyone's town; `?engine=old` until Dec 14

## What changed
- `/town` draws with the world engine, all five looks on (Eric, Dec 7: "go keep all five"). `?engine=3d` still works; `?engine=old` (anyone's) draws the old town until **Dec 14**. Decision: `docs/decisions/2026-12-06-world-engine.md`; town page: "The world engine".
- The engine draws on the town's own canvas (until now a canvas of its own under it, which the door and board zooms missed). The old renderer's leftovers are on a 2D canvas that's never shown.
- **When it can't start (our call, with the audit's #4):** no WebGL 2: "Chess Town can't run on this device." The engine failing to start loads the town again on the old renderer, once, until Dec 14 (then: one reload, then "The town didn't load. Please retry."); its pictures never leak and the districts stay until it has started. A context lost and not back: the Nov 13 rule; lost and back: the loading card, the pages again.
- **The statue's close-up in 3D** (Eric: "walking up to the statue no longer zooms in"): `town/close3d.ts`, the old one's trigger, timing, framing, finer drawing, faded near figures and line-by-line quote, on the engine's lens. Statues take taps.
- Tap bugs found as every spec moved over: far ground took no tap (`lens.ts toGround` now exact) and a tall far wall took one only at its foot (`boxUnder`). "Building the town…" shows while the engine builds. On a 1x screen a tag is painted at its own size (small white text went dim).
- The specs' hooks answer for the engine (`__townAt`, `__townCam`, `__townTags`, `__townNames`, `__townPaint`, `__townCall`; canvas pixels in canvas pixels).
- **The preview's town** (Eric, preview only): on chessroyale-preview on workers.dev (host start and end, never hunchess.com), 25 more guests, 12 on random rides, your pawn on the grasshopper; `?crowd=`/`?ride=` override. `settings.ts PREVIEW_TOWN`.

## Checks changed (old → new). No guard test edited.
- Eric's guards pass unchanged on the engine: context lost, no WebGL 2, name tags, Alfil's Pyramid, chat, leave, Hidden Boss room, home taps.
- `town-street-render` "/town?engine=3d" (new here) → "/town (Dec 7 …)"; new: "the world engine can't start …". `town` new: "walking up to a statue zooms in …". `town-street` start: sky along the top, whole width → middle half (rows run to the edge since Dec 7).
- On `?engine=old` until Dec 14, each with its reason, as tests of the old renderer's own atlas, districts, picture service or shader: `town-street-load` ×5; `town-street-render` (only what's near, bubble ahead, pixel ratio, loss while loading); `town-fixed` (ramp step).
- Unit: `test-switches` "?engine=" and "the preview's town"; `world-engine` all five looks on. Typecheck and 3,530 app unit tests pass.

## Still red (full suite, run 47968986097)
- Not in 3D yet (the second helper's): the "zzz" (`town-afk` :76), an item's loop frames (`town` :1934), the ride state hook (`town` :1502, :1827), the lamp and doorway glow points (`town` :382, :651). A sky sliver at street level (`town-rows` :101, 0.0095 vs 0.005, phone).
- `zebra-home` :285 (phone, "the bakery comes into view"): green in the two runs before, red on both tries here, 2 of 2 locally. Not placed yet.
- Follow-ups: sun, moon, stars, clouds; droplets; ride trails; snow caps. The old renderer still loads and keeps its own decoded pictures under the engine (and makes the statues' finer drawings): move them when its code goes.

## Frame rate (`@perf`, phone slowed 4x; the town's perf specs are phone-only)
| | Old | Engine |
| --- | --- | --- |
| Tap to first frame (ref. jobs, limit 8) | 4.1 to 4.4 | 4.5 to 4.8 |
| Longest load task | 674 to 685 ms | 1,355 to 1,429 ms (over the 1-job limit: build in slices) |
| Busy, our code a frame: empty / 55 players | 12.2 / 11.4 ms | 7.2 / 9.8 ms |

Stills: `notes/assets/world-engine-default/` `town.png` (every key size, dusk), `night-phone.png`, `night-computer.png`, `statue-closeup-phone.png`, `preview-crowd-phone.png`. Lane: full.

## neon's audit (merged from claude/world-engine-audit)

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
