Title: The world engine: Chess Town on Three.js behind `/town?engine=3d`

## What changed
- **A world engine** (`packages/app/src/world/`), the town its first world: Three.js `0.170.0` (pinned), a depth buffer, static geometry built once, one texture array. Per frame only the camera and the figures change. Its own chunk, loaded only with the switch: 127 kB gzipped.
- **Behind a switch:** `/town?engine=3d` (anyone's). Without it nothing changes. Test switches: `?ride=<ride id>`, `?look=`. Decision: `docs/decisions/2026-12-06-world-engine.md`. How it works, Eric's tries, every measurement and call: `docs/areas/town-square.md`, "The world engine".

## What a player sees with the switch
- The old camera, number for number. Every building whole with its art, or left out when it stands across the line of sight to your pawn; rows run to the screen's edge. Against a row behind the camera, the camera turns to face it and stays. Sprites are never cut or striped; your pawn and the rides are as sharp as in the old town.
- Different from the old town: nothing shows through a building; far buildings fade into the sky; the light doesn't turn with the camera. Not in 3D yet: the sun, moon, stars and clouds; an item's loop frames; the "zzz"; a statue's close-up; run droplets and ride trails; snow caps on walls.

## Look pass (Dec 7): keep or drop each (`feel.ts look3d`; try on a page with `&look=none` or `&look=pools+glow`)
- `pools`: at dusk and night lamps and lit windows light the ground, the walls near them and whoever stands there; buildings shadow a lamp. One baked picture of the ground, one texel a pixel. `look-1-pools.jpg`
- `glow`: a soft glow round each lit window in its own color; flames flicker as in the old town. `look-2-glow.jpg`
- `skyEase`: the sky, the tint and the lights ease to each new reading of the clock. `look-3-sky-ease.jpg`
- `camEase`: a turn or a zoom re-aimed midway keeps its speed; from rest it is the same curve and time, and a drag still follows the finger. `look-4-camera.png`
- `sunSide` (ours): at dawn, dusk and night walls turned to the sun are warm and the others cool. `look-5-sun-side.jpg`
- By day none changes a pixel: 144 day views, look off next to look on, differ only where the walkers are (`look/spin-day/`). All five together: `look-all.jpg`.

## Frame time (the same walk under `?report`; headless WebGL is software, so read the ratios)
| Setup | Our code, old | Our code, 3D | Frames, old | Frames, 3D |
| --- | --- | --- | --- | --- |
| Computer 1360 x 948, DPR 2, CPU 1x, day | 3.2 ms | 1.7 ms | 6.0 fps | 7.5 fps |
| CPU 4x, day | 11.0 to 13.9 ms | 6.3 ms | 4.6 to 5.0 fps | 6.0 fps |
| Phone (iPhone 13's box), CPU 4x, day | 10.8 to 12.2 ms | 6.5 ms | 12 to 15 fps | 15 fps |

| 3D at night, look off to all five on (medians of 3 pairs in turn) | Our code | Frames | Draws | Triangles |
| --- | --- | --- | --- | --- |
| Computer, DPR 2, CPU 1x | 1.69 to 1.72 ms | 4.78 to 4.07 fps | 46 to 49 | 29,600 to 44,700 |
| Computer, CPU 4x | 8.11 to 7.31 ms | 3.85 to 3.50 fps | 46 to 49 | the same |
| Phone, CPU 4x | 5.97 to 6.63 ms | 11.75 to 10.15 fps | 44 to 47 | the same |

By day the look costs nothing (39 or 40 draws, as before). At night this software renderer loses 9 to 15% of its frame rate with all five on, about half from `pools` and a third from `glow`. **A real GPU could not be measured from here**, and that reading decides what stays on: `/town?engine=3d&sky=night&report` on Eric's laptop against the same with `&look=none`.

## Checks
- New: `packages/app/test/world-engine.test.ts` (28, 7 of them the look pass), `town-table-games.test.ts` (5), one in `test-switches.test.ts`, and `e2e/town-street-render.spec.ts` "/town?engine=3d". New test hook `__townSky(look)`.
- Changed, inside that e2e test (new in this PR): the look pass's check added (at night the pools are baked and the soft glows drawn; by day and with `?look=none`, none); the two ArrowDown presses of "against a row" hold the key until you've stepped, where they tapped it (old: `keyboard.press`; new: `down`, the step, `up`). No check from `main` changed or removed. Locally: typecheck and the unit tests pass; that e2e test passed 6 of 6 on both projects after the key change (before it, its desktop half lost the tap's race 3 times in 8: the town page's "Local runs"). Lane: targeted; every spec runs (`package.json` and `test-switches.ts` changed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs1ZvmvYp9UN5bCjRG
