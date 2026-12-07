Title: The world engine: Chess Town on Three.js behind `/town?engine=3d`

## What changed

- **A world engine** (`packages/app/src/world/`), general, the town its first world: a world is data (ground, blocks, sprites, figures,
  light, snow), drawn with Three.js `0.170.0` (pinned): a depth buffer, static geometry merged once by chunk, one texture array for
  every atlas page. Per frame only the camera and the figures change. Decision: `docs/decisions/2026-12-06-world-engine.md`.
- **The town as a world** (`town/world-town.ts`, `town/engine3d.ts`): the same plan, boxes and baked pictures. No new art, no new bake.
- **Behind a switch.** `/town?engine=3d` (anyone's; read as the page opens). Without it nothing changes: the old renderer draws as before.
- Three.js is in its own chunk, loaded only with the switch: **126 kB gzipped** (490 kB), engine included.

## What a player sees with the switch

- Every building is a solid block: nothing shows through, no slanted cuts, rows run past the camera. A building between the camera and
  you is cut by one upright plane behind your pawn and shows a flat dark fill on the cut.
- Flat ground to the horizon (the old one curved away); far things fade into the sky. The light on walls and roofs no longer turns
  with the camera. Figures and trees stand upright in the world, so from high up they look a little shorter.
- Drawn in 3D: ground, buildings, roofs, signs' lettering, props, bosses, bots, sidekicks, players, name tags, homes' names, a boss's
  bubble, edge chips, the pressed square and the ring where you're headed, cards, the hint, day to night, lit windows and lamps, snow.
- **Not in 3D yet:** the park tables' boards and pieces; rides and an item's loop frames (a rider shows as a pawn); animated fronts and
  props (first frame only); the "zzz"; a statue's close-up; clouds, sun, moon and stars; run droplets and ride trails; coming back from
  a lost WebGL context; the far zoom on a phone holds every page at full size (88 MB on the GPU).

## Frame time (computer 1360 x 948, DPR 2, the same walk, headless: WebGL is software, so read the ratios)

| CPU | Our code, old | Our code, 3D | Frames, old | Frames, 3D |
| --- | --- | --- | --- | --- |
| 1x | 3.4 ms | **1.2 ms** | 6.0 fps | **15.0 fps** |
| 2x | 5.7 ms | **2.5 ms** | 6.0 fps | **10.0 fps** |
| 4x | 11.0 ms | **4.7 ms** | 5.0 fps | **8.6 fps** |

29 draw calls and about 1,700 triangles a frame in 3D. `?report` works in 3D (its parts: Camera, Bosses, Others, Labels, Chips, Submit).
The GPU meter (`claude/town-gpu-meter`) isn't on main, so no GPU-side number. Stills, old next to 3D: `notes/assets/world-engine/`.

## Checks

- New: `packages/app/test/world-engine.test.ts` (18: blocks closed, rows merged, step walls, the atlas, the camera, the town as a world).
- New: `e2e/town-street-render.spec.ts`, "/town?engine=3d": it draws, nothing missing from the bake, your tag, a tap and a key walk you.
- No existing check changed or removed. The whole of `e2e/town-street-render.spec.ts` passes locally, both projects (13 of 13).
- Lane: targeted (new drawing path behind a switch; `packages/app/package.json` changed, so the PR runs every spec).

## Next, in the order a player would notice

Tables' boards; rides and animated fronts; the sky's clouds and sun; context loss; a phone's memory (far copies by district); then
retire the old renderer's loading under the switch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJe7VTMC3XS6WwG9y
