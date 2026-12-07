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
- **blocks**: closed boxes. A footprint, a height, a picture or a plain color for each wall, roof faces, a lid. A block is seen
  from outside only (no floor, no inside faces) and is whole or not there: every block has all its walls, so any block can be left
  out on its own and its neighbors still stand closed.
- **sprites**: things standing still (trees, lamps, benches): camera-facing rectangles of pixel art, alpha-tested; their
  see-through pixels blended.
- **figures**: sprites that move (players, bots, bosses). The game sets where each stands and which picture it shows, each frame.
- **lights**: the hour's light and fog; lit windows and lamps at dusk and night.
- **weather**: snow, one GPU particle system.

| File | What it is |
| --- | --- |
| `world/types.ts` | The world as data. |
| `world/blocks.ts` | Pure: every block's walls, roof and lid as triangles by chunk, the sprites and lights one mesh a kind, each block's bounds, and the near side's rule (`nearSide`). No Three.js. |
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

## Eric's second try (Dec 7, later)

"Why is this getting worse every time ... stand somewhere and hold like the mouse and do a 360, and every single angle looks
horrific." And of his pawn: "Look at how shitty the coloring is around the [pawn] now ... It's all like pixelated." His own
diagnosis of the slabs: "if you're running down a town street left and right, then yeah, you don't want to show the buildings that
are in front of you because then it would block your view. But ... if you're running ... vertically ... then you would want to
have the sides of you rendered out."

What was wrong, and what replaced it:

- **The near cut sliced buildings.** It was one upright plane across the screen behind your pawn: every building it crossed,
  the rows beside you too, showed a flat face on the cut, a quarter of the screen at some headings. A sign's lettering and an
  arch stayed behind and floated over the face. **Now a block is never sliced: it is whole or not there** (`blocks.ts nearSide`,
  the same rule in the shader; what leaves one out changed once more on his third try, below). A sign and a wall's lights go with
  their block. A block left out isn't tapped, and its home's name isn't shown.
- **Every block has all its walls.** The first builds left out the wall two touching blocks share (Eric's "3 buildings could just
  be one ... if the inner walls are shared"). With blocks left out one by one, a neighbor's shared wall shows, so it has to be
  there. It costs nothing while both stand: it faces into its neighbor and the depth buffer drops it.
- **A covered side has a picture.** The bake makes no picture of a side a taller neighbor covers. Such a side wears its own
  picture where the bake has it (another of that box stands with the side free), else its opposite side's mirrored, else its own
  front's (the same bricks and windows, a little narrower). The old renderer drew nothing there.
- **The pawn was magnified texel by texel and cut out at half alpha.** Your pawn, a bot's and a ride's frames are smooth pictures
  drawn at one size and shown at another. They are now filtered, with smaller copies for when they're small, their color stored
  times their alpha (no dark fringe), and blended after everything solid, the farthest first. The bosses and sidekicks are pixel
  art and stay as they were.
- **The shadows are the old town's two**: the soft one and the contact shadow under the base, flat to the screen, under the hour's
  tint.
- **Far blocks melt into the sky** smoothly, up to four squares past the rim, as the old renderer draws them. They were thinned
  out with a dither pattern: the Colosseum's wings looked like ghosts.
- **A held press's run** steers by the camera the engine drew with: the 3D town sets the town screen's own view.

## Eric's third try (Dec 7, night)

On the build above a block was left out when all of it was nearer the camera than the line behind you (the old renderer's rule
for a wall), or when it reached over that line within 2 squares of the line of sight. Running down a street, that dropped the rows
beside you from your pawn's line down, and the bottom corners of the screen were bare ground. Eric: "it's still like making the
stuff disappear too soon when you're running ... it should just be going up all the way ... really close to the edge ... you
shouldn't see those empty gaps." And of standing against a row that was hidden because it was behind the camera: "when I'm on the
lighter square tile, which is like right up against the building, I think at that point it's fine for it to just rotate around,
like do an auto rotate. So you're facing the buildings."

- **Only what stands across the line of sight is left out.** A block is left out when it reaches the near side (from
  `streetNearCut` behind you toward the camera) within `NEAR_WAY` (0.4) squares of the line from the camera to your pawn: the
  line of sight crosses it or grazes it. Being nearer than you is no reason any more. The rows lining a street stand whole down to
  the bottom of the screen; a row you walk along, a square from your pawn's middle, is outside the way and stands too.
- **Against a row, the camera turns to face it, and stays** (`Town.tsx`, where `turn.aim` is called; with the world engine only, the old renderer's camera is
  left as it is). Stopped on a square right against a building of a row (`Town3D.buildingOn`) with that row behind the camera,
  the camera turns to face the row, the same eased turn as a home's strip (`streetTurnMs`), and that heading is the base heading
  from then on, as a look round locked in is. Eric, on the first version, which turned back as you stepped away: "once the camera
  does its 180 spin, we want to just keep that as now what it's set to. But then if we were to run down to the other side of the
  street ... it would flip 180, but then not auto flip back." So stepping away doesn't turn it; reaching a row behind it on the
  other side turns it again. It never starts during a drag's look round or while you walk (a held key), a home's strip keeps its
  own heading, and it doesn't fire in a lane one square wide (a building right ahead too). Then nothing of the row needs leaving
  out.

The bar from here (the director's): at any of 8 headings and 3 zoom steps, the 3D town looks at least as good as the old renderer
at the same spot. `notes/assets/world-engine/spin/` has the sheets, old next to 3D, for six spots.

## The look pass (Dec 7)

Eric, after the fourth build ("looking better now"): "if we're doing this on the new engine, you'd think we would actually be able to
even improve on the look a little bit ... as opposed to being like, let's cut corners to make it faster ... make it look a bit nicer
and feel like the animation, the lighting ... that's the point of designing your own engine, is that you can have total control."
His bar is unchanged: "butter smooth on a laptop with battery ... it must be smooth and the code clean."

Five small things, each its own switch in `feel.ts look3d` (set one false and the 3D town draws without it), each tried on a page
with `?look=` (`?look=none`, or the names to keep on: `?look=pools+glow`). By day none of them changes a pixel: the spin check drew
144 views (6 spots, 3 zoom steps, 8 headings) with the look off and on, and the only pixels that differ are the walkers'.

1. **`pools`: lamps and lit windows light what's round them.** At dusk and night a lamp lights the ground under it, the walls near it
   and whoever walks through, and a lit window lights the street under it. It is one small picture of the whole ground, 4 texels a
   square (216 x 216 for the town), baked once as the town loads from the glows the world already has (`world/lightmap.ts`): a glow
   lying at a lamp's foot or in front of a door is a pool, a glow up a wall is a window. A lamp's light stops at a building, so the
   ground behind one is in its shadow. Every world shader reads one texel of it at dusk and night and none by day. The light is added
   in the thing's own colors over the tint and by the room left to full brightness, so a lit patch of ground keeps its checks and the
   pale ground of dusk barely changes. It replaces the flat pool that was drawn under each lamp as a picture facing the camera.
   Baked, because a list of lights in the shader costs every pixel a loop and caps how many lights a world can have; a texel costs
   the same for 47 lamps or 4,000.
2. **`glow`: a lit window glows softly, and flames flicker.** Each window's light gets a soft glow in the air round it, 0.42 squares
   out, in the window's own color (Ginger's are ice-blue, the funhouse's pink): one more rectangle a light, shaded by a few lines with no
   texture read, all in one draw at dusk and night. The candles, lanterns and torches the art marks sway as they do in the old town
   (`lightFlicker`), worked out per light in the vertex shader. A full-screen bloom was the other way; it costs two more passes over
   every pixel on a laptop at 2 device pixels, which is the opposite of the bar.
3. **`skyEase`: the hour turns without a step.** The town reads the clock once a minute. The engine now eases the sky's colors, the
   tint, the haze and the lights' strength to each new reading over that minute, where they used to jump (a small jump each minute
   of a blend, a big one coming back to a tab). The fog's distances are the camera's and are still taken at once.
4. **`camEase`: a turn or a zoom caught midway keeps its speed.** A turn re-aimed while it turns (the camera sent on round to face a
   row, a snap locked in by setting off) and a second press of − or + used to stop dead and start again. Now the new move starts at
   the speed the old one had (`turn.ts glideAt`). A move from rest is the same curve and takes the same time as before, so nothing
   is slower and nothing lags a finger: a drag still turns the camera with the finger, frame for frame.
5. **`sunSide` (ours): the low sun has a side.** At dawn, dusk and night the walls turned to the sun (west and a little south, the
   side the art's own shade is lightest on) take a warm light and the ones turned away a cool shade, so a street at dusk catches the
   sunset. By day both are 1. One multiply a pixel of a wall.

**Calls made:**
- The switches are the engine's (`world/types.ts Look`); the town's numbers are in `feel.ts` (`look3dPools`, `look3dGlow`,
  `look3dSun`). The engine still knows nothing about the town: any world with glows gets pools.
- A light's color is read from its own baked piece (its mean color, as the fronts' tones are read), once as the town loads.
- The light on a figure is its foot's, less toward its head. A tall boss's head is a little darker than its feet under a lamp.
- `camEase` is on only with the world engine. The old town's camera is as it was.
- Not done here, and why: the sun, the moon, the stars and the clouds are still missing from the 3D sky (the next job on the list,
  and the biggest lift left at night); shadows cast by figures in lamplight would need the lights per pixel.

Cost and stills: `notes/pr-body-world-engine.md`, "Look pass"; `notes/assets/world-engine/look/`.

## What changes in the look

- **Solid buildings.** Every building is a closed block drawn with the depth buffer: nothing shows through one, and none is cut at
  a slant or sliced. A building is whole or left out (above).
- **A building near you that the old town dropped wall by wall** now stands whole unless it's across the line of sight: at some headings a
  nearby building fills a corner of the screen where the old renderer showed the street through its missing walls.
- **Far things.** What stands stays crisp up to the old rim's far band, then fades into the sky's own color at its height on the
  screen. The old renderer made far things see-through there.
- **Light.** The walls and roofs take their shade from one sun direction in the world. In the old renderer the light turned with the
  camera.
- **Labels** (name tags, homes' names, a bubble) are drawn at their own size over the world; one whose figure is behind a building is
  left out.
- **The canvas's pixels** are the old renderer's (at most 2 device pixels a CSS pixel). A cap of 1.5 on computers was tried for
  the GPU's sake (44% fewer pixels a frame) and taken back: a name tag and a pawn were a little softer than the old town's on a
  laptop, and Eric's bar is that they're as sharp. `?dpr=1.5` shows the town with fewer, in either renderer, to try on a laptop
  on battery.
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
- A block's lid sits just under its lower eave, so it never lies in a flat roof's own plane.
- Under the switch the old renderer is kept for what the town screen still reads from it (the chips' faces, a dressed pawn's picture,
  the labels' fonts), on Canvas 2D: it puts nothing on the GPU and the page holds one WebGL context. Its loading of the first
  districts' files still runs; retiring that is listed as next.
- All full pages are loaded at once (88 MB on the GPU for a player's town). Streaming them by district, with the far copies, is the
  phone's follow-up.
- A block has no inside: no floor and no faces turned away, and the blocks are drawn nearest first. Drawing the insides was most
  of a frame's overdraw (a frame at 1360 x 948, 2 device pixels a CSS pixel, software GL: 155 ms with them, 120 ms without).
- The park's table games keep the old renderer's look-only rules in a module of their own (`table-games.ts`), so the old renderer is
  left as it is; when it goes, its copy inside `render.ts` goes with it. A board costs one comparison a frame while no move is on.
