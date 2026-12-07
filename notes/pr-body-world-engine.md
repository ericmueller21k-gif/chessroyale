Title: The world engine: Chess Town on Three.js behind `/town?engine=3d`

## What changed

- **A world engine** (`packages/app/src/world/`), general, the town its first world: a world is data (ground, blocks, sprites, figures,
  light, snow), drawn with Three.js `0.170.0` (pinned): a depth buffer, static geometry merged once by chunk, one texture array for
  every atlas page. Per frame only the camera and the figures change. Decision: `docs/decisions/2026-12-06-world-engine.md`.
- **The town as a world** (`town/world-town.ts`, `town/engine3d.ts`): the same plan, boxes and baked pictures. No new art, no new bake.
- **Behind a switch:** `/town?engine=3d` (anyone's). Without it nothing changes. Three.js is its own chunk, loaded only with the
  switch: **127 kB gzipped**. Under the switch the old renderer stays on Canvas 2D: one WebGL context, nothing of its on the GPU.

## What a player sees with the switch

- Every building is a solid block: nothing shows through, no slanted cuts, rows run past the camera. A building between the camera and
  you is cut by one upright plane behind your pawn and shows a flat dark fill on the cut.
- Flat ground to the horizon; far things fade into the sky. The light no longer turns with the camera. Figures stand upright in the
  world, so from high up they look a little shorter.
- **Not in 3D yet:** a game played out on a table's board, its clock and the ring under a free stool (boards show the set-up); an
  item's loop frames; the "zzz"; a statue's close-up; clouds, sun, moon and stars; run droplets and ride trails; snow caps on walls.
  The old test hooks (`__townCam`, `__townTags`, `__townNames`) still read the old renderer.

## Frame time (computer 1360 x 948, DPR 2, the same walk, 2 runs each; headless WebGL is software, so read the ratios)

| CPU | Our code, old | Our code, 3D | Frames, old | Frames, 3D |
| --- | --- | --- | --- | --- |
| 1x | 2.9 ms | **1.3 ms** | 6.7 fps | **15.0 fps** |
| 2x | 5.7 ms | **2.7 ms** | 6.0 fps | **12.0 fps** |
| 4x | 10.1 ms | **6.2 ms** | 5.5 fps | **10.0 fps** |

32 draw calls and about 2,600 triangles a frame in 3D. `?report` works in 3D (its parts: Camera, Bosses, Others, Labels, Chips, Submit).
The GPU meter (`claude/town-gpu-meter`) isn't on main, so no GPU-side number. Stills, old next to 3D, and every key size:
`notes/assets/world-engine/`.

## Checks

- New: `packages/app/test/world-engine.test.ts` (19) and `e2e/town-street-render.spec.ts` "/town?engine=3d" (it draws, nothing missing
  from the bake, your tag, a lost context comes back, a tap and a key walk you). No existing check changed or removed.
- Locally: that spec file passed whole on both projects (13 of 13) at `1513d98b`; after it only the 3D check and the unit file were
  re-run. The full unit suite and the other specs are CI's. Lane: targeted (`packages/app/package.json` changed: every spec runs).

**Next:** a table's game on its board; clouds and sun; the "zzz", a statue's close-up; a phone's memory (pages by district: all 88 MB
are on the GPU now); retire the old renderer's loading under the switch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJe7VTMC3XS6WwG9y
