# History: the town square

Moved here word for word from [the area page](../areas/town-square.md) on Dec 11, 2026 (the page split). This is the record of how
things got the way they are. For how the town works today, read [town-square.md](../areas/town-square.md) and
[world-engine.md](../areas/world-engine.md).

## How the world engine got here (moved from its decision note, Dec 7)

The module map, who owns what, Eric's tries and what each changed, the look pass and the calls made along the way. What the engine does today is the list above.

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
  drawn at one size and shown at another. They are now filtered when small, from smaller copies (enlarged, nearest: Dec 9), their color stored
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

**Cost, as measured here** (the same walk under `?report`, at night, medians of three pairs taken in turn): our own code's time is the same; a night frame has 49 draws where it had 46 and 44,700 triangles where it had 29,600; by day
nothing of the look runs. On this machine's software renderer the frame rate at night is 9 to 15% lower with all five on (a laptop's
window at 2 device pixels: 4.78 to 4.07 fps; the slowed phone: 11.75 to 10.15), about half of it the pools' texel and a third the
glows' blending. A software renderer pays for every pixel's work on the CPU; a real GPU could not be measured from here, and that is
the reading that decides whether each switch stays on: `/town?engine=3d&sky=night&report` on Eric's laptop, against `&look=none`.

Stills: `notes/assets/world-engine/look/` (a sheet a switch: day, dusk and night, a laptop and a phone, before and after).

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
  are on. The sprites and the lights were one mesh a kind for the whole world (a rectangle each, a few hundred in all: cheaper drawn
  whole in one call than chunk by chunk in ten); since the audit (Dec 7) they're by a chunk four times the blocks'. About 40 draws a
  frame by day, about 50 by night.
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

**The look pass, one switch at a time** (one run each, at night, a laptop's window at CPU 1x / at 4x / the slowed phone, against the look off
at 4.74 and 4.61 / 3.94 and 3.61 / 10.83 and 10.49 fps at the start and the end of the set): `pools` 4.31 / 3.56 / 10.12 fps, the same
46 draws; `glow` 4.44 / 3.54 / 10.34 fps, 48 or 49 draws and 15,300 more triangles; `sunSide` 4.60 / 3.72 / 11.08 fps, the same
draws; `skyEase` and `camEase` not measurable. By day, off and on: 4.96 and 5.11, 3.81 and 3.92, 11.11 and 11.08 fps.
**By day nothing matched moved:** 144 day views (6 spots, 3 zoom steps, 8 headings), the look off next to the look on
(`notes/assets/world-engine/look/spin-day/`, 18 sheets): the median view differs in 0.8% of its pixels and the most in 9.1%, and what
differs is the walkers (each page has its own bots and bosses; `most-different-cells.png`).

## Local runs (from the PR's notes, Dec 7)

- The look pass, locally: the `/town?engine=3d` test passed on the desktop project alone 5 of 5 and on the phone 6 of 6. Run on
  both projects in one go, its desktop half failed 3 times in 8 at the "against a row" step: the second ArrowDown left you on
  (47, 26). The commit before the look pass passed 4 of 4 the same way. The step tapped the key (`keyboard.press`), and a tap walks
  you only if a frame comes while the key is down; the camera's numbers there are the same with `camEase` on. The two presses now
  hold the key until you've stepped, as the other specs' arrows do: 6 of 6 on both projects since. Why the tap lost the race more
  often on this build wasn't found.
- Locally: that spec file passed whole on both projects (13 of 13) at the last build. Once in seven runs its old-renderer `?report`
  test failed on the phone project (the panel 602 px tall in a 599 px box, since #1315's GPU line); 4 of 4 on a rerun. Not from this
  PR, and not fixed here. Lane: targeted (`packages/app/package.json` changed: every spec runs).
- The director's "a drag walks you in 3D": from a fresh page a drag walks you in neither renderer; a press held still for over a
  second starts the game's run in both (the script's middle step). The run's steering did read a stale camera in 3D: fixed.
