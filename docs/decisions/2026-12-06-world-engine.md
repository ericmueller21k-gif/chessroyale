# The world engine: Chess Town on Three.js (Dec 6, 2026)

## The call

The town's drawing layer is replaced by a real 3D engine, Three.js, built as a general **world engine** (`packages/app/src/world/`).
The town is its first world. It ships behind a switch, `/town?engine=3d`; without the switch the old renderer draws as before, until
Eric says otherwise.

## Why (Eric, Dec 6, night)

- "i honestly care most about this town not being laggy any more its a joke"; "good code will fix the issue."
- The buildings near the camera look like "4 lines drawn"; they "should be filled", solid "straight blocks" running to the bottom of
  the view, "no disappearing effect", "should not cause any drops"; a building is an object with a "fillable" switch; "3 buildings
  could just be one in coding terms, if the inner walls are shared."
- "we're effectively building our own engine for the town and maybe that's why it's taking so long to get right? Like instead of just
  using blender or something or a normal game engine?"
- "The key is we can build on what we're building here, the future may be full size maps, dungeons."
- "if things shift a bit it's fine if it's for the best, pixel by pixel doesn't need to be a hard rule if a change is better for
  optimization, especially if it makes the engine easier to build."

The old renderer (`town/render.ts`, `paint-gl.ts`, `boxes.ts`) is a hand-made painter's-order engine: no depth buffer, no near-plane
clipping, every wall strip and roof face worked out on the CPU each frame. That is the cause of the see-through buildings, the
paper-thin fronts and slanted cuts near the camera, the gaps, and the lag. A depth buffer and geometry built once remove the cause.

## The module map

`packages/app/src/world/` knows nothing about the town. A world is data (`types.ts`):

- **ground**: a grid of squares, a color a square (light and dark), seams drawn in the shader; it may wrap east-west.
- **blocks**: closed boxes. A footprint, a height, a picture or a plain fill for each wall, roof faces. `fill` is on by default: a
  filled block has a floor, and its inside is one flat color, so a block cut by the camera reads as solid. Touching blocks in a row
  share their inner walls: the shared part is left out, and only a step wall remains where their heights differ (`blocks.ts
  mergeRows`).
- **sprites**: things standing still (trees, lamps, benches): camera-facing or fixed quads of pixel art, alpha-tested.
- **figures**: sprites that move (players, bots, bosses). The game sets where each stands and which picture it shows, each frame.
- **lights**: the hour's light and fog; lit windows and lamps at dusk and night.
- **weather**: snow, one GPU particle system.

| File | What it is |
| --- | --- |
| `world/types.ts` | The world as data. |
| `world/blocks.ts` | Pure: closes blocks, merges rows, cuts step walls, lays the triangles out by chunk and atlas page. No Three.js. |
| `world/lens.ts` | Pure: the camera's numbers (height, pitch, distance back, focal length, lens center) as a view and a projection; a world point to the screen and a screen point to the ground. |
| `world/engine.ts` | Three.js: the renderer, the chunks, the sprites, the figures, the light, the sky, the snow. Loaded only with the town page. |
| `town/world-town.ts` | The town as a world: built from `street.ts`, `boxes.ts`, `world.ts` and the baked pictures. |
| `town/engine3d.ts` | The town screen's side: feeds the engine the camera and the figures each frame, answers taps. |

## Who owns what

- **The engine owns** drawing: the depth buffer, clipping at the near plane, frustum culling by chunk, the static geometry (merged
  once at load into one mesh a chunk and atlas page), the light and fog, the snow, and the projection (a world point to the screen,
  a tap to the ground).
- **The game owns** everything else: the map, who walks where, the chase camera's numbers (`turn.ts`, `feel.ts`, `zoom-steps.ts`),
  taps and keys, cards, chat. Each frame it hands the engine the camera and where the figures stand. Nothing else changes per frame.

## How a full-size map or a dungeon plugs in

It is other data for the same engine. Static geometry is already cut into chunks (`WorldData.chunk` squares a side), each culled
on its own. A bigger map streams by chunk: build a chunk's mesh when the camera comes near it and drop it when it's far, and load
its atlas page the same way (the town's baked pages are already filed by district). A dungeon is blocks with `fill` on and a ceiling
for a roof, with its own lights. Neither needs engine changes beyond the loader that decides which chunks are in.

## What changes in the look

- **Solid buildings.** Every building is a closed block drawn with the depth buffer. Nothing shows through a building, and nothing is
  cut at a slant. Where the camera would stand inside a row (the row between the camera and your pawn), the blocks are cut by one
  upright plane just behind your pawn and show a flat fill on the cut, in place of the old partial-alpha fade and missing fronts.
- **Flat ground.** The old camera bent the ground into a small round world with a rim. The 3D ground is flat, and distance fades into
  the sky's color with fog. The horizon sits a little differently.
- **Light.** The walls and roofs take their shade from one sun direction in the world. In the old renderer the light turned with the
  camera.
- **Props** (trees, lamps) are camera-facing sprites cut out by alpha test: hard pixel edges, no fade near the camera.
- **Not drawn yet in 3D** is listed in the PR body and updated as it lands.

## Calls made along the way

- Three.js `0.170.0` exactly, with `@types/three` `0.170.0`, in `packages/app/package.json`. It is imported only by `world/engine.ts`,
  which the town page loads with a dynamic `import()` when the switch is on: home and the games don't pay for it.
- The 3D engine reads the same baked pictures as the old renderer (the manifest and the district pages under `/town-pictures/`). No
  new art and no new bake.
- For the first preview the old renderer's loading still runs under 3D mode, because the town screen's cards, chat and chips read from
  it. It draws nothing. Removing it from 3D mode is listed as next.
