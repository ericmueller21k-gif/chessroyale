Title: The world engine: Chess Town on Three.js behind `/town?engine=3d`

## What changed

- **A world engine** (`packages/app/src/world/`), general, the town its first world: a world is data (ground, blocks, sprites, figures,
  light, snow), drawn with Three.js `0.170.0` (pinned): a depth buffer, static geometry built once, one texture array for every atlas
  page. Per frame only the camera and the figures change. Decision: `docs/decisions/2026-12-06-world-engine.md`.
- **The town as a world** (`town/world-town.ts`, `town/engine3d.ts`, `town/tables3d.ts`): the same plan, boxes and baked pictures. No
  new art, no new bake.
- **Behind a switch:** `/town?engine=3d` (anyone's). Without it nothing changes. Three.js is its own chunk, loaded only with the
  switch: **127 kB gzipped**. Under the switch the old renderer stays on Canvas 2D: one WebGL context.
- **Test switch `?ride=<ride id>`:** your pawn on that ride, in either renderer (`/town?engine=3d&ride=riding-chirp`).

## What a player sees with the switch (after Eric's three tries, Dec 7)

- **The old camera, number for number**, at every zoom step, on a phone and a computer (a unit test holds it to `camera.ts proj`).
- **Every building is whole, each face with its picture, or it isn't there.** None is sliced. A building is left out only when it
  stands across the line of sight from the camera to your pawn; the rows lining a street run whole to the bottom of the screen. A
  covered side, which the old town never drew, wears its own picture, its opposite side's mirrored, or its own front's.
- **Against a row, the camera turns to face it, and stays** (3D only): stopped right against a row that's behind the camera, the
  camera eases round to face it and keeps that heading as you step away; a row behind it across the street turns it again. Not
  during a drag, not while you walk, not on a home's strip.
- **A sprite is never cut or striped** by a wall behind its foot or by another figure.
- **Your pawn, the bots' and the rides** are filtered and blended, as sharp as in the old town at DPR 1, 2 and 3; the old two shadows.
- **The park's tables:** boards, pieces and clocks are built once. A board is written only while a move's piece slides and its clock
  once a second; a frame in which no game moves writes nothing and costs one comparison a table.
- **Visible differences from the old town:** nothing shows through a building; a building near the camera stands whole where the
  old town dropped its near walls; far buildings fade into the sky instead of turning see-through; the light doesn't turn with the camera.
- **Not in 3D yet:** an item's loop frames; the "zzz"; a statue's close-up; clouds, sun, moon and stars; run droplets and ride trails;
  snow caps on walls. The old test hooks (`__townCam`, `__townTags`, `__townNames`, `__townRide`'s box) still read the old renderer.

## Frame time (the same walk under `?report`, 2 runs each; headless WebGL is software, so read the ratios)

| Setup | Our code, old | Our code, 3D | Frames, old | Frames, 3D |
| --- | --- | --- | --- | --- |
| Computer 1360 x 948, DPR 2, CPU 1x | 3.2 ms | **1.7 ms** | 6.0 fps | **7.5 fps** |
| CPU 2x | 6.8 ms | **3.2 ms** | 5.5 fps | **6.7 fps** |
| CPU 4x | 11.0 to 13.9 ms (3 runs) | **6.3 ms** | 4.6 to 5.0 fps | **6.0 fps** |
| Phone (iPhone 13's box), CPU 4x | 10.8 to 12.2 ms | **6.5 ms** | 12 to 15 fps | **15 fps** |

34 to 39 draw calls and about 13,000 triangles a frame (23,000 at night, with the lights). The GPU meter runs round the engine's frame;
headless offers no GPU timer, and "busy at the next frame" read 0% for both. With `?dpr=1.5` the computer's 4x run is 8.6 fps.

## Look pass (Dec 7, after Eric's "make it look a bit nicer and feel like the animation, the lighting")

Five switches in `feel.ts look3d`, each on its own, 3D only. `?look=` tries them on a page: `/town?engine=3d&sky=night&look=none`
is the town as it was before them, `&look=pools+glow` keeps those two on. By day none changes a pixel.

| Switch | What a player sees | How | Its sheet |
| --- | --- | --- | --- |
| `pools` | At dusk and night a lamp lights the ground under it, the walls near it and whoever walks through; a lit window lights the street under it; the ground behind a building is in the lamp's shadow. | One picture of the ground, 216 x 216, baked as the town loads from the glows the world already has (`world/lightmap.ts`); a shader reads one texel of it, and none by day. It takes the place of the flat pool drawn under each lamp. | `look-1-pools.jpg` |
| `glow` | A soft glow round each lit window in its own color; candles, lanterns and torches flicker as in the old town. | One more rectangle a light, shaded with no texture read, all in one draw; the flicker in the vertex shader. | `look-2-glow.jpg` |
| `skyEase` | The sky, the tint, the haze and the lights ease to each new reading of the clock, where they used to step. | A few numbers eased a frame while they differ. | `look-3-sky-ease.jpg` |
| `camEase` | A turn or a zoom re-aimed midway keeps its speed, where it used to stop dead and start again. From rest it is the same curve and time as before, and a drag still turns the camera with the finger. | `turn.ts glideAt`: the old curve plus the speed it's caught at. | `look-4-camera.png` |
| `sunSide` (ours) | At dawn, dusk and night the walls turned to the sun take a warm light and the ones turned away a cool shade. | One multiply a pixel of a wall; by day both are 1. | `look-5-sun-side.jpg` |

**Nothing matched by day moved:** 144 day views (6 spots, 3 zoom steps, 8 headings), the look off next to the look on, in
`look/spin-day/` (18 sheets). The median view differs in 0.8% of its pixels and the most in 9.1%, and what differs is the walkers
(each page has its own bots and bosses): `most-different-cells.png` shows the three most different views with their differences in white.

**Frame time, the same walk under `?report`** (PERF_TABLE)

**Left out, and why:** a list of lights in the shader (a loop a pixel, and a cap on the lights; the baked picture costs one texel
for any number); a full-screen bloom (two more passes over every pixel); the sun, moon, stars and clouds, which are the next job
and the biggest lift left at night.

## Stills (`notes/assets/world-engine/`)

- `look/`: the look pass, a sheet a switch (day, dusk and night, a laptop and a phone, before and after), and `look/spin-day/`.
- `spin/`: old next to 3D at 6 spots, 8 headings, 3 zoom steps (18 sheets), and a north-south and an east-west street, mid-street
  and against a row (3 more). `against-a-row.png`: the camera's turn, old next to 3D.
- `pawn-old-vs-3d.png`: the pawn close up, day and night, laptop DPR 1 and 2, phone DPR 3. `key-sizes.png`: every key size.

## Checks

- The look pass: 7 more in `world-engine.test.ts` (a glow at a foot is a pool and one up a wall a window; the pools' reach, color,
  shadow, walls' feet and wrap; the meshes with the look on; the sun's side; the carried speed; the switches), and one check added to
  the `/town?engine=3d` e2e test (at night the pools are baked and the soft glows drawn, by day none is drawn, `?look=none` has
  neither). New test hook `__townSky(look)`. No existing check changed or removed.
- New: `packages/app/test/world-engine.test.ts` (21), `town-table-games.test.ts` (5), one in `test-switches.test.ts`, and
  `e2e/town-street-render.spec.ts` "/town?engine=3d" (it draws, nothing missing from the bake, your tag, a lost context comes back, a
  tap and a key walk you, a table's board is written only when its game moves, the camera turns to face a row you stop against and stays turned as you step away: that last check, new in this PR, first
  expected the heading back at north, before Eric's "keep that"). No existing check changed or removed.
- Locally: that spec file passed whole on both projects (13 of 13) at the last build. Once in seven runs its old-renderer `?report`
  test failed on the phone project (the panel 602 px tall in a 599 px box, since #1315's GPU line); 4 of 4 on a rerun. Not from this
  PR, and not fixed here. Lane: targeted (`packages/app/package.json` changed: every spec runs).
- The director's "a drag walks you in 3D": from a fresh page a drag walks you in neither renderer; a press held still for over a
  second starts the game's run in both (the script's middle step). The run's steering did read a stale camera in 3D: fixed.

**Next:** the sun, moon, stars and clouds; the "zzz", a statue's close-up; a phone's memory (pages by district: all 88 MB are on the GPU now); bake
the covered sides' own pictures; retire the old renderer's loading under the switch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJe7VTMC3XS6WwG9y
https://claude.ai/code/session_01JuCWRs1ZvmvYp9UN5bCjRG
