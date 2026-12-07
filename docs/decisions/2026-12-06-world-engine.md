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
- **sprites**: things standing still (trees, lamps, benches): camera-facing rectangles of pixel art, alpha-tested; their
  see-through pixels blended.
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
| `town/tables3d.ts`, `town/table-games.ts` | The park's chess tables: boards and pieces built once, a game's moves written only when they happen. |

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

## Eric's first try, and what it changed (Dec 7)

Eric tried the first build on his preview: "the viewing angles should have not changed, and I just verified they're not right."
The first build was true 3D: flat ground, real perspective on every wall, figures standing upright in the world. It also showed
sprites cut and striped by the walls behind them and by each other (a lollipop fused into the building behind it, a lamp striped
into a wall, a pawn striped through a boss).

**The camera is now the old one, number for number.** The lens takes the old camera's height, distance back, pitch, focal length
and lens center at each zoom step, its curved ground and its rim. Heights stand parallel to the screen: a point up a wall is drawn
straight above its foot, at its foot's size, as the old renderer drew every wall and figure. A unit test holds the engine's lens
to `camera.ts proj` at every zoom step, on a phone's box and a computer's. This is still a depth buffer and geometry built once:
the bend and the upright heights are a few lines of the vertex shader.

**A sprite is never cut or striped (our call).** A sprite stands whole at its foot's depth, 0.3 squares nearer, so a wall behind
its foot never cuts it. Two figures on one spot keep the order they were handed over in, a tiny step of depth each, so neither
stripes through the other. A sprite is hidden only by a building in front of its foot. The ground is drawn only where nothing
stands (the stencil), so it never cuts into a sprite's foot. The 0.3 is under a third of a square: a thing must stand at least that
far behind a wall's line to go behind it, which nothing in the town comes close to breaking.

## What changes in the look

- **Solid buildings.** Every building is a closed block drawn with the depth buffer. Nothing shows through a building, and nothing is
  cut at a slant. Blocks nearer the camera than `streetNearCut` behind you are cut away, always, as the old renderer's near cut did.
  Where the cut crosses a block the engine draws one flat face in the block's own tone (its front's mean color, in shade), so a cut
  building reads as a solid thing sliced clean. The first build showed the hollow inside on the cut, and through a shared wall the
  neighbor's inside in another color: the face is the fix for the cause.
- **Far things.** What stands stays crisp up to the old rim's far band, then fades into the sky's own color at its height on the
  screen and is gone at the rim. The old renderer made far things see-through there.
- **Light.** The walls and roofs take their shade from one sun direction in the world. In the old renderer the light turned with the
  camera.
- **Shadows.** A figure's shadow is a soft round one on the ground, in the town's warm dark. The props keep the shadows drawn in
  their own art.
- **Labels** (name tags, homes' names, a bubble) are drawn at their own size over the world; one whose figure is behind a building is
  left out.
- **The canvas's pixels.** At most 1.5 device pixels a CSS pixel on a computer and 2 on a phone or tablet (the old renderer: 2 on
  both). On a laptop that is 44% fewer pixels for the GPU each frame. `?dpr=2` shows it at 2.
- **Not drawn yet in 3D** is listed in the PR body and updated as it lands.

## Calls made along the way

- Three.js `0.170.0` exactly, with `@types/three` `0.170.0`, in `packages/app/package.json`. It is imported only by `world/engine.ts`,
  which the town page loads with a dynamic `import()` when the switch is on: home and the games don't pay for it (126 kB gzipped).
- The 3D engine reads the same baked pictures as the old renderer (the manifest and the district pages under `/town-pictures/`). No
  new art and no new bake. Every page goes on the layers of one texture array, so a chunk is one draw whatever pages its pictures
  are on. The sprites and the lights are one mesh a kind for the whole world (a rectangle each, a few hundred in all: cheaper drawn
  whole in one call than chunk by chunk in ten). About 40 draws a frame, by day and by night.
- Three.js always makes the drawing buffer with an alpha channel. A blended pixel that left the frame's alpha under 1 let the page
  show through the canvas: the first build's shadows were lighter than the ground. Every blended material now keeps the frame's
  alpha at 1 (`engine.ts OVER`).
- Opaque things are drawn nearest first (blocks, sprites, figures), then the ground, then the sky, so the depth buffer skips hidden
  pixels. Cut-outs are alpha-tested and fades are dithered: nothing is sorted and nothing is blended but shadows, lights and labels.
- A covered side wall has no baked picture (the bake leaves out sides a taller neighbor covers). Such a side is a plain wall in the
  block's fill color, and where two blocks stand back to back on one line `mergeRows` takes the shared part out of both.
- A block's lid sits just under its lower eave, so it never lies in a flat roof's own plane.
- Under the switch the old renderer is kept for what the town screen still reads from it (the chips' faces, a dressed pawn's picture,
  the labels' fonts), on Canvas 2D: it puts nothing on the GPU and the page holds one WebGL context. Its loading of the first
  districts' files still runs; retiring that is listed as next.
- All full pages are loaded at once (88 MB on the GPU for a player's town). Streaming them by district, with the far copies, is the
  phone's follow-up.
- A block has no inside: no floor and no faces turned away, and the blocks are drawn nearest first. With the cut's face drawn, the
  inside was never seen, and drawing it was most of a frame's overdraw (a frame at 1360 x 948, 2 device pixels a CSS pixel,
  software GL: 155 ms with the insides, 120 ms without).
- The park's table games keep the old renderer's look-only rules in a module of their own (`table-games.ts`), so the old renderer is
  left as it is; when it goes, its copy inside `render.ts` goes with it. A board costs one comparison a frame while no move is on.
