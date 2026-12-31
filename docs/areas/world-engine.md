# The world engine (`/town`'s drawing)

How the town and its rooms are drawn: the world engine (`packages/app/src/world/`: Three.js, the lens, the lightmap, the pen), the
town's side of it (`town/engine3d.ts`, `world-town.ts`, `Town.tsx`'s `eng`), the frame
report, and the load and the bake. Moved from [town-square.md](town-square.md) on Dec 11, 2026 (the page split); what the town does
(the map, the homes, the rooms, the challenges, the chat) stays there. How the engine got here: [docs/history/town-square.md](../history/town-square.md).

## How it works (everyone's town since Dec 7)

`/town` draws the town with the world engine: Three.js, a depth buffer, static geometry built once
([decision](../decisions/2026-12-06-world-engine.md)). Behind a switch from Dec 6; everyone's since Dec 7
(Eric: "go keep all five"), with all five looks on. The renderer before it is gone since Dec 31
([decision](../decisions/2026-12-31-old-town-renderer-gone.md)): "the old renderer" below is that one.
- **When it can't start** (Eric, Dec 7: "We're not going to support these random ass old phones anyway."). Never the old town. No
  WebGL 2: "Chess Town can't run on this device." at once, nothing loaded. The engine failing to start (`startTown3D` throws: no context,
  or Three.js; its decoded pages let go) or its context lost and not back within `LOST_WAIT_MS` of the page showing: one reload of the 3D
  town; failing again within 2 minutes of that reload (`RETRY_WINDOW_MS`), "The town didn't load. Please retry." with Retry instead of a
  second reload (`Town.tsx fail`, gl-fail.ts), reported as "no-context" or "not-back", then "retry".
  (Dec 7 to 8 a failing start loaded the old town once instead.) A context lost and back: the loading card comes up, the town's pages are
  fetched again and put on the GPU (`Town3D.refill`, `Town.tsx restoreTown3D`), then it draws again; nothing is drawn meanwhile
  (`dark()`). Lost while the town loads (`loadTown`), the same under the load's own card: the engine builds all but the pictures, and they go
  on the GPU once the context is back (since Dec 31; until then the town came up without its buildings, or stayed blank). Guards (unchanged, now on the engine): `e2e/town-street-render.spec.ts` "the street town's WebGL context lost: …",
  `e2e/problems.spec.ts` "the town on a device without WebGL 2 …"; the failing start: `e2e/town-street-render.spec.ts` "the world engine
  can't start: …".
- **The engine** (`packages/app/src/world/`) knows nothing about the town. `types.ts`: a world as data (ground, blocks, sprites, light).
  `blocks.ts` (pure): every block's walls, roof and lid as triangles by chunk (seen from outside only: no floor, no inside faces),
  the sprites and lights by a chunk four times the blocks' (`chunkSide`; Dec 7, the audit), each block's bounds on its corners, the
  atlas's shelves (`packAtlas`: a narrow page beside another), and the near side's rule (`nearSide`). `lens.ts`
  (pure): the camera's numbers, a world point to the screen, a tap to the ground. `engine.ts`: the Three.js renderer; the only file
  that imports Three.js (`three@0.170.0`, pinned), loaded by a dynamic `import()` only when the switch is on.
- **The town as a world** (`town/world-town.ts`): the plan's ground, every box of `boxes.ts` as a closed block with its baked front,
  sides, rear and roof, the props that aren't boxes as sprites. The pictures are the bake's own pages (`manifest.ts`), found by name.
  Each block's inside color is its front's own tone in shade (`pictureTones`, read from the pages once as the town loads).
- **The town screen's side** (`town/engine3d.ts`, `Town.tsx`'s `eng`): each frame it sets the camera and hands over where every boss,
  bot, sidekick and player stands. Taps (`pick`), a card's anchor and the first-time hint read the engine's projection. A tap finds
  a building on its own drawn outline (`boxUnder`: each box's footprint crossed by the tap's screen column, up to its drawn top), so
  a roof drawn up in the sky is tapped and so is a far building whose foot the curved ground draws on a nearer row; a figure standing
  behind a building isn't tapped through it (`pick`: the building wins unless the figure is nearer, or within 0.35 squares of its
  front). Dec 7, the audit: until then a tap above the horizon found nothing and one on a building could take a bot hidden behind it.
  The engine
  draws on the town's own canvas (`canvas.town-canvas`, `data-engine="3d"`, `data-backend="webgl"`; Dec 7: until then a canvas of its
  own under it, which the door zooms' transform missed), so its taps, its door and board zooms and its WebGL rules are the engine's.
- **The camera is the old one, number for number** (Eric, Dec 7: "the viewing angles should have not changed"). `engine3d.ts aim`
  works the view out with `camera.ts setView` (the zoom step's numbers, the box's shape) and gives the lens its height, distance back,
  pitch, focal length, lens center, the ground's curve and the rim. Heights stand parallel to the screen (`LensSet.upright`): a point
  up a wall is drawn straight above its foot at its foot's size, as the old renderer drew every wall and figure.
  `world-engine.test.ts` holds the lens to `camera.ts proj` at every zoom step, on a phone's box and a computer's.
- **A sprite is never cut or striped.** It stands whole at its foot's depth, 0.12 squares nearer (`engine.ts SPRITE_NEAR`; 0.3 until
  Dec 8, which brought a tree or a pawn a quarter square behind a corner or a fence in front of it: the audit's section 6 #4), and figures on one spot keep the
  order they were handed over in, by a hair of depth (0.02 squares at most; until the audit, up to half a square, which brought a
  later bot in front of a nearer one or a wall). One nearer the camera than that is held at the near plane, never cut away. Only a
  building in front of its foot hides it. The ground is drawn where nothing stands (the
  stencil), so it never cuts into a foot. The art's see-through pixels (a prop's soft shadow, the fountain's spray) are blended after
  everything solid.
- **Smooth figures.** Your pawn, a bot's and a ride's frames are smooth pictures shown at any size: shown smaller than their pixels,
  filtered and mipmapped; shown bigger, nearest, never smoothed up (Eric's rule, Dec 9: docs/rules/eric.md, `town/sharp.ts`); yours is made big and only shrunk, each pixel an average (`FigureDraw.shrunk`, `world/averaged.ts`, Dec 22; in a room, the pen's `imageSmoothingQuality` "high"); their color
  stored times their alpha (held to 0..1 as it's lit), blended after everything solid and after the lights' glows, the farthest first
  (`engine.ts` `SMOOTH`): the meshes by their farthest figure, and two sharing a picture within their mesh (`Batch` `sorts`). They write
  no depth (Dec 8, the audit's section 6 #1: a nearer pawn's soft edge cut a hole in one behind it); a snowflake just behind one is
  drawn over it. The bosses and sidekicks are
  pixel art: each texel as it is. A figure's shadows are the old renderer's two (the soft one, the contact shadow), flat to the
  screen (`Engine.shadow`).
- **A building is whole or not there** (Eric, Dec 7: "it should just be going up all the way ... really close to the edge"). No
  block is sliced. A block is left out only when it stands across the line of sight: it reaches the near side (from
  `streetNearCut` behind you toward the camera) within `NEAR_WAY` (0.4) squares of the line from the camera to your pawn. Every
  other block stands whole, each face with its picture, down to the screen's edge; a covered side wears its own picture, its
  opposite side's mirrored, or its own front's (`world-town.ts side`). The rule is `blocks.ts nearSide` and the shader's
  `NEAR_SIDE`; a sign and a wall's lights go with their block, a block left out isn't tapped, and its home's name isn't shown.
  Hedges always stand (`Block.stays`); the Colosseum is left out like any building (Dec 24: with the camera turned round, it hid you).
- **Against a row, the camera turns to face it, and stays** (with the world engine only; `Town.tsx`, where `turn.aim` is called):
  stopped on a square right against a row's building (`Town3D.buildingOn`) with the row behind the camera, the base heading turns
  half round, so the camera eases round to face the row (`streetTurnMs`) and stays that way as you step away. A row behind it on
  the other side of the street turns it again. Not during a drag's look round, not while you walk, not on a home's strip, not in a
  lane one square wide.
- **A figure turned round is mirrored about its foot** (`engine3d.ts putFig`), so it stays on its shadow; **a boss over your own pawn is
  see-through** (`boss-body.ts`, Dec 24, [decision](../decisions/2026-12-24-boss-see-through.md)).
- **Every figure whole on screen** (Eric, Nov 4): a boss, a bot or a sidekick fades out before the box's foot or side would cut it
  (`engine3d.ts edgeFade`, the old renderer's rule).
- **The hour and the weather:** the sky's colors, the tint and the lights from `sky.ts`. What stands stays crisp up to the old rim's
  far band and fades into the sky there (a block melts away over four squares past the rim, never dithered); the ground takes the
  old light haze. The lamps, the lanterns, the flames and a handful of windows shine (below, "The lights"); snow on
  the ground and roofs, and falling as one GPU particle system.
- **Over the world:** name tags (the old rule: yours always, the others' near you), the homes' names, a boss's bubble, each a picture
  made once and drawn at its own size; none for a figure behind a building (`hidden`: the ground from the figure to the camera's foot
  walked for a building drawn over its head). The signs' lettering lies on the fronts as decals. The edge
  chips, the pressed square and the ring where you're headed follow the old renderer's rules from the engine's projection.
- **The look pass** (Dec 7; Eric: "make it look a bit nicer and feel like the animation, the lighting"; why, the calls and the cost: "The look pass" below):
  five switches in `feel.ts look3d`, each on its own, by day none changing a pixel. `?look=` tries them on a page
  (`?look=none`, or the names to keep on: `?look=pools+glow`; `engine3d.ts lookOn`, `townLook`).
  - `pools`: at dusk and night the lamps and the few lit windows light the ground, the walls near them and whoever stands there.
    `world/lightmap.ts` (pure): `lampsOf` finds the lights among the world's glows (one at a foot is a pool, one up a wall a window),
    `bakePools` makes one picture of the ground (`look3dPools.texels` a square), a lamp's light stopped by buildings; `engine.ts LIT`
    reads a texel of it. With it on, the pool drawn under a lamp as a picture is left out.
  - `glow`: a soft glow round each light of its own in its own color, never round a window (`Glow.light`; `blocks.ts` "halo" mesh,
    `engine.ts HALO_FS`; `look3dGlow`), and the flicker of the lights the art marks (`lightFlicker`, `engine.ts SWAY`: a wall's
    lights and the street lamps' flames alike, since Dec 8).
  - `skyEase`: the sky's colors, the tint, the haze and the lights ease to each new reading of the clock over `skyCheckMs`
    (`Engine.setLight`, `easeLight`); the first reading is taken as it is.
  - `camEase`: a turn or a zoom re-aimed midway starts at the speed it had (`turn.ts glideAt`, `Turn`, `LookAround` and
    `StreetZoom`'s `carry`); from rest, the same curve and time as ever. 3D only.
  - `sunSide`: at dawn, dusk and night a wall turned to the sun takes the light's color and one turned away the shade's
    (`look3dSun`; a wall's green in `blocks.ts`, `Light.lit` and `Light.shade`).
  - Each light's own color: `world-town.ts glowTones`, read from the pages as the town loads.
- **One WebGL context.** A room is
  drawn on this same context, by the engine's ordered layer (Dec 9: "Inside a shop", "Rooms on the engine").
  `Engine.dispose` gives the context back (`forceContextLoss`) and takes its listeners off; a disposed or lost engine draws nothing,
  and a refill landing after the town closed is let go.
- **What it lets go** (Dec 7, the audit): a picture the game is done with leaves the engine with its mesh, geometry and material
  (`Engine.forget`, the kept things a `Set`). Someone leaving or changing clothes lets their outfit and ride go unless someone here
  wears the same (`Town.tsx forget3d`), their name tag goes once no one of that name is here (`Town3D.forgetTags`), your old outfit
  goes as you change (`youArtIs`), and a ride's frames go as rides.ts frees them (`watchRiderDrops`). Guard: `e2e/town-street-render.spec.ts`
  "the world engine lets go of what it made": in and out of a shop ten times, the GPU's counts don't grow (`__town3d().held`).
- **What a frame costs** (Dec 7, the audit): figures, shadows and labels are meshes that grow as a frame needs (`Batch`: 16-bit
  indices, 16,383 at most) and upload only what the frame wrote; a moving front's frame uploads its four corners; the tables write
  only the pieces that move. The sprites and the lights are culled by chunk, the signs and tables by their box; a light past the
  fog's end is moved off the screen whole and its clear pixels aren't blended. A zoom moves the fog alone (`setFog`).
- **Sprites past the fog and solid sprites** (Dec 18, the token maze's forest: [decision](../decisions/2026-12-18-maze-fill.md)). A sprite
  or figure whose foot is past the fog's end is moved off the screen whole in `SPRITE_VS` (every pixel of it was discarded anyway; the
  maze's software-GPU frame rate went from 8 to about 15 fps with that line alone). A sprite marked `solid` (types.ts; the middle of a
  maze tree's crown) is drawn with no alpha test (`NO_TEST`, its own `solid` chunks, before the others): a shader that may discard
  loses the GPU's early depth test, so only a solid sprite's hidden pixels are skipped before they're shaded.
- **Neon's second audit, fixed** (Dec 8; [decision](../decisions/2026-12-08-world-engine-audit-2.md); measured before and after there):
  - *Nothing piles up off the screen:* a static mesh is written only while it's drawn. The moving pictures (`Anims`) skip a chunk off the
    screen and catch up the frame it's back; the game's sprite sets (`OwnSet`, the park's tables) send what was written as one part
    with the next frame that draws them, and the tables write nothing while the park is past the fog. No buffer waits on more than
    `RANGES` (8) parts. Until then Three.js kept every part asked for a mesh it didn't draw, for as long as it stayed off.
  - *The game's own pictures share pages* (`Engine` `spotOf`, `Shelves`): name tags, the homes' names, bubbles, the "zzz", dressed pawns,
    item frames, rides' frames and marks, the sun, the moon and the clouds go on 2048-texel pages (8 texels apart, mipmapped), one draw a
    page and kind (labels, smooth figures, the sky's pictures), not one a picture. A page with nothing left on it starts again empty; a
    full page mostly let go is packed again. A crisp label (the "zzz", the quote's panel) is read texel by texel (`LABEL_FS`).
  - *The soft pass only where it's needed:* a sprite whose picture (or a frame of it) has see-through pixels is drawn again, blended
    (`softOf`, read once from the pages as the world loads; `blocks.ts` kind "soft"). In the town every sprite chunk has some, so this
    saved triangles, not draws.
  - *Past the fog's end, nothing:* a boss, a bot or a player standing there isn't posed, shaded or handed over (`Town3D.pastFog`, the
    shader's own measure). Their shadows fade with the fog as they do (`FLAT_FS`; Eric: yes, Dec 8).
  - *The load a step at a time under the card:* the town's art, its world, the engine, each atlas page's upload, the see-through
    check, the meshes, the light bake, the GPU's meshes, the signs and the tables, each its own task (`startTown3D`, `Engine.load`;
    the bake's buffers taken in turn, 16-bit indices made once). Then `Engine.warmUp`: every shader compiled (Dec 9; Dec 24: `programsReady`, our own `compileAsync`, whose wait ends with the engine, so
    where the GPU offers KHR_parallel_shader_compile they link side by side without blocking the card), then used once in a frame
    of its own never shown, one after another, and each program's link checked once; then one frame of the town drawn under the card
    with every label and ride frame it needs (`Town3D.warmUp`). The first frame shown costs a frame.
  - *A crowd goes up between frames:* a frame makes no label and puts no picture on the GPU. New labels, a dressed pawn's picture, an
    item's frame or a ride's frame are asked for and made and put on their pages between frames (`Town3D.between`, in Town.tsx's
    `pumpSoon` slice, `picSliceMs`): each is drawn from the frame after (plain, or on foot,
    until then; a tag at a new pixel ratio or a new size keeps drawing its last picture until the new one is made). Fixed on the way:
    `forgetTags` read a sized tag's key (`tag|bot|Name|10`, a screen under 1.5 device pixels a CSS pixel) as the name "Name|10", so every
    sized tag was let go each time it ran. Measured first: making a page's smaller copies again on every frame that brought a picture cost a crowd's arrival a
    third more a frame, and writing each picture's own smaller copies from canvases cost more still.
  - *The decoded baked files* are let go once on the GPU (`startTown3D`); a lost context's recovery fetches them again.
  - *Close-ups let go:* the statue's finer drawing, quote lines and panel leave the GPU as you leave the statue and at a new pixel ratio
    (`Close3D.clear`).
  - *The full run's two failures* (Dec 8, #1333, both green on main): **a town's load waited on the GPU process** (`town-ranked.spec`,
    a fourth town not ready in 90 s): Three.js reads UNPACK_ROW_LENGTH and UNPACK_IMAGE_HEIGHT back before each copy, which Chrome
    asks the GPU process each time, and its own shader check asks three questions more a program. With three other towns drawing on CI's
    software GPU each question waits a turn behind their frames: about 200 a load, 27 s of a fourth town's 30 (old renderer: 7.5 s).
    The engine's context answers the two settings from its own record (`keepUnpackState`), Three.js's shader check is off and
    `warmUp` checks each link once, and the warm-up's renders go one after another, not a frame apart: 10.4 s. **A tap point 0.3 px off
    a figure** (`town.spec` "Hollow's card"): `Town3D.tapPoint` took a point its `pick` confirmed at that point only, and the tap's whole
    pixel landed on Hollow beside his cave. It now asks for 2 px of room every way, as the old renderer's `clearAt` does.
- **The canvas's pixels:** the old renderer's (at most 2 device pixels a CSS pixel; `?dpr=1.5` tries fewer).
- **The park's tables** (`town/tables3d.ts`, `town/table-games.ts`): each table's slab, board, pieces and clock characters are built
  once (one picture, the tops as decals, one mesh of small sprites with a slot for every piece and clock character). Two sitting
  play a game (`stepGame`: the old renderer's look-only moves); only the pieces a move moves are written, while they slide,
  and the clock once a second (it holds at "99:59") (`Engine.sprites` gives back a set whose `put` moves one sprite). A frame in which no game moves
  writes nothing (`__town3d().tableWrites`). A waiting table's free stool has its ring on the ground.
- **Also in 3D:** rides (their frames put on the GPU a few a frame, ahead), moving fronts and props (the fountain's water: four
  texture points rewritten as a frame turns), and a lost context's recovery (the pages fetched and put back).
- **Taps far off** (Dec 7, found as every town spec moved to the engine): `lens.ts toGround` meets the curved ground exactly (a quadratic;
  its search didn't settle far up the screen, so a tap on ground drawn far ahead landed nowhere), and `engine3d.ts boxUnder` walks down
  the screen from the tap at each foot's own size (an eighth of a square, 2 px at least), so a tall far wall takes a tap from its foot
  to its top (until then only the Colosseum's lowest part did).
- **The specs' hooks answer for the engine** (Dec 7): `__townAt` (`Town3D.tapPoint`: a point the engine's `pick` confirms, with
  `TAP_ROOM_PX` of room every way since Dec 8), `__townCam`'s
  `figures`, `you` and `boxes` (`figureBoxes`, `drawnBox`, `boxDraws`), `__townTags`, `__townNames`, `__townPaint().snow` and `backend`,
  `__townCall`'s spot (`figureSeenAt`), and the canvas's pixels in its own pixels, as `getImageData` takes them (`Engine.pixels`).
- **A statue's close-up** (Dec 7; Eric: "walking up to the statue no longer zooms in on it like it should"; `town/close3d.ts`): the
  old renderer's on the engine's lens. The same trigger and timing (`Town.tsx stepClose`, whose `close` state the engine shares), the
  same framing (the statue magnified to fill `closeTop`..`closeBottom`, above or beside the buttons), handed
  to the lens through `setView`'s `mag` and shift (`engine3d.ts aim`). The finer close-up drawing (made on the loading screen,
  `render.ts TownLooks.makeClose`) crossfades in over `closeSwap`; figures and their tags nearer than the statue
  fade (`closeNearFade`); no chip lies over it; the quote is written on the panel line by line as labels (its layout kept for the last panel size, so a size it fits only smaller isn't wrapped again each frame, Dec 21). Statues take taps
  (`pick`, `tapPoint`).
  Tests: `e2e/town.spec.ts` "the bronze/marble statue …" and "walking up to a statue zooms in on it with the world engine …".
- **The preview's town** (Eric, Dec 7; `settings.ts PREVIEW_TOWN`, `test-switches.ts previewHost`): only on chessroyale-preview on
  workers.dev (the host's start and its end both, so hunchess.com never matches), 25 more guests wander by default, the first 12 on a
  ride each picked at random, and your pawn rides the grasshopper. `?crowd=N` (0: none) and `?ride=` still override. Unit check:
  `test-switches.test.ts` "the preview's town".
- **Everything the old town drew is in 3D** (Dec 8, the finish; `docs/decisions/2026-12-08-world-engine-finish.md`):
  - *The sky:* the sun or the moon and the clouds are the old renderer's own pictures and places (`sky-draw.ts SkyPainter.place`,
    which both renderers call), handed to the engine each frame as sky pictures (`Engine.skyPic`: a screen rectangle, drawn only where
    the sky shows, under the hour's tint). Each look's pictures are made and put on the GPU as the town loads (`Town3D` keeps them by
    key). The stars are one set of points made once a box size (`Engine.setStars`), shown by the night's weight (`starShine`); the
    twinkle is worked out in the shader, so a frame writes nothing for them.
  - *The "zzz"* over an away player: zzz.ts's three Zs (`zAt`, shared with the old renderer) as crisp labels beside the head, at the tag's
    size, for everyone; not over a building the pawn is behind (`Town3D.zzz`).
  - *An item's loop frames:* the frame of the moment (`loopAt`) as a second smooth figure over the still, in the same place, ordered a
    hair nearer (`FigureDraw.over`).
  - *Your trail:* the droplets running on foot (a flat mark, `Engine.mark("drop")`) and on a ride its marks (its pictures lying where
    they landed, as figures): the destination's ring never on a ride or while its frames are coming.
  - *A ride on its way:* your pawn on foot stands in its box and under its tag, so nothing moves as it comes.
  - *Snow caps:* a town wall's and the Colosseum's ring's and portal's tops (`Block.caps`): in the block shader, a wall's texel with a
    clear one up to four texels above it takes the snow, only while it snows.
  - The specs' hooks read these from the engine: `__townRide` (the ride's state, `marks`, `ring`), `__townYou().item`,
    `__townHere` (`drawn`, `tag`: each tag carries its person's index, so two players of one name are told apart), `__townAt("lamp")`
    and `__townAt("light")` (`Town3D.lampAt`, `lightAt`: the lamp's glass and a home's lit doorway as the engine stands them).
- **A boss's home keeps its own lights** (Dec 8): its art's few lights (a lit doorway, a lantern, a counter) always shine, as a light of
  its own does; `litWindows` leaves its block alone and counts only the rows' windows. Until then a lit doorway up off the ground
  counted as a window and went dark unless picked (Babur's Circus, Folio's door: `e2e/town.spec.ts` "the lights at dusk and night",
  "Folio's Folded House").
- **A building's screen box is its own** (Dec 8): `tapPoint` and `boxDraws` put a building's box round its footprint's middle
  (`camX + wrapFX(x - camX)`); they had it round the camera's column (`x - wrapFX(x - camX)` is the camera's x), so only a home you
  stood in front of could be found.
- **The lights** (Eric, Dec 7: night "is way too many lights ... just the street lights is probably enough, and a couple windows in
  a couple of the buildings lit is plenty ... like how the Battle Tower just has a few lights on"). The bake marks each light piece
  (`paint-jobs.ts`, its flags: 1 flickers, 2 a light of its own, the art's spots with a `halo` and the pools). A light of its own (a
  lamp, a lantern, a sconce, a flame) always shines, with its glow in the air. A window shines only if it's one of the handful
  `world-town.ts litWindows` picks: `feel.ts litWindows` (3%) of the town's 2,537 windows, two to a building, on its front where it has windows (76 windows on 39 of 188 on Dec 8, before
  the homes were left out), by a fixed seed; a boss's home keeps all its own lights and isn't counted (below, Dec 8). Every other window is a dark pane: not among its wall's glows, so no light, no pool share and no glow in the air. The
  street lamps' flames flicker (`park.ts PARK_LAMP_LIGHTS`, in both renderers). Halo rectangles: 2,560 a copy of the town before
  (each drawn in up to three wrap copies: the audit's ~7,550 a frame), 23 after (the lanterns, sconces and flames up a wall). The old renderer is unchanged (it lights every window).
  Tests: `world-engine.test.ts` "a handful of windows lit …", "… a light of its own gets its soft glow …; a window none", "a lamp's
  flame flickers …".
- **Building on the world engine** (Eric, Dec 7: "I want to be able to say, let's build a new building, or this new dungeon, and it
  gets built, and it doesn't have sloppy, slow code."). A world is data (`world/types.ts`); only `world/engine.ts` touches Three.js
  (guard: `world-engine.test.ts` "no file of the game but world/engine.ts uses Three.js"). What a world hands it and what it gets free:
  - *A building:* a `Block` (a footprint, a height, a `WallArt` a side, roof faces) in `WorldData.blocks`. Free: merged into its chunk's
    mesh, culled by chunk, closed from outside, left out on the near side whole, faded at the rim, lit by the hour, the pools and the sun's
    side, snow on its roof, freed with the world. Taps and what hides what: `world/index.ts` (`WorldIndex`, built from `WorldData`:
    `at` a ground point, `pick` a screen point on the drawn outline, `hides` a point behind it; `solid` and `top` from the world). Where
    the ground wraps, `pick` projects a block whole in the copy nearest its middle (Dec 12, #1381: corner by corner, one standing across
    the line opposite the focus took every tap on the screen).
  - *A light:* a `Glow` on a wall or a sprite (`light: true` for a lamp, a lantern, a flame; none for a window, and leave out a window
    that's dark). Free: its picture, its pool on the ground (baked once, stopped by buildings), its glow in the air, its flicker
    (`flicker`), chunked and culled, off by day.
  - *A thing standing:* a `Sprite`. Free: chunked and culled, never cut by a wall behind it, its soft pixels blended, its frames moving.
  - *A figure:* `Engine.figure` each frame (a `FigureDraw` reused, never a new object). Free: an atlas picture (a boss) in one mesh, a
    picture of the game's own (a pawn, an enemy, an effect) on a shared page, a draw a page, not a figure; grown as a crowd needs, only
    what it wrote uploaded, ordered by depth, its shadows (`Engine.shadow`), skipped past the fog by the game (`pastFog`). A label
    (`Engine.label`) the same, on the same pages. New pictures go up with the next frame drawn (`warm` ahead of it); a world that brings
    many at once hands them over between frames (`Town3D.ready`, `between`; `Engine.copyPictures`).
  - *Its load:* `new Engine` then `await engine.load(pages, pause, step)` and `await engine.warmUp(pause, step, sliceMs)`, under the loading
    card: nothing of it is one long task (shaders used a program at a time, a frame every `sliceMs`), each step named on the card
    (`EngineStep`, load-steps.ts), and the first frame shown costs a frame. The engine's code is fetched as the town starts loading,
    beside the pictures (`engineModule`, Dec 8).
  - *A room or a dungeon:* another `WorldData`. Not free yet: below.
  - **Before the first room or dungeon** (neon's second audit, section 2; Eric, Dec 8: "you can make those changes" to this split: not
    built now, as no world uses them yet and they'd be untested code). That job starts with these:
    - *Depth-tested ground, sized from the fog* (#2). The ground is drawn where the stencil says nothing stands, with no depth test, at
      height 0, on a grid of `GRID` (30) squares each way. Stairs, pits, bridges or a second floor break it, and a map zoomed out past
      the fog's 30 squares runs off its edge. Fix: draw the ground depth-tested and depth-writing (drop the stencil trick), size its grid
      from the fog's end (or chunk it), and let `GROUND_FS` read a tile picture, not only a color a square.
    - *Inside faces and a cutaway a wall* (#3). A block is seen from outside only (`FrontSide`), and the near side leaves out a whole block.
      Inside a room its walls vanish, and the near rule hides the whole room. Fix: an interior or two-sided wall in `WorldData` (a wall
      segment of its own), and a cutaway of the walls turned away from the camera on the near side, not the whole block.
    - *Lights that move* (#4). `bakePools` is static, on the main thread, and grows with the map's area (a map 4x bigger: 16x the bake).
      A dungeon needs a torch you carry, spells, braziers lit and put out. Fix: keep the bake for fixed lamps, and add a few (4 to 8)
      nearest moving lights as uniforms, read in `LIT` beside `uPools`.
    - *A world swapped on one context* (#6). The engine and its WebGL context live and die with one world. Going from the town into a
      room means two contexts or a new one (Safari allows few; every shader compiled again). Fix: split the renderer, the shaders and the
      game's pages (kept) from the world's chunks, atlas and light bake (`Engine.setWorld(world, pages)`, swapped).
  - Every GPU object is made by the engine and let go by `Engine.dispose` or `forget`; its frame (`begin`, `figure`, `label`, `mark`,
    `shadow`, `draw`) allocates nothing.
- Test hook: `__town3d()` (draw calls, triangles, meshes and how many of each kind were drawn, the lights whose pools were baked, what the bake lacked, the labels drawn,
  what the GPU holds (`held`), the horizon's line, each home's roof on the screen and each person's drawn box; the game's pictures on the
  shared pages (`own`: pages, pictures, copied, the most with one frame, repacks, looks put up), the atlas's layers, the blocks).
  `__townPictureSum()`: the town's pictures in its bake and a hash of its atlas read back.
- `?report` names the 3D frame's parts (Camera, Bosses, Others, Labels, Chips, Submit: the engine's own draw), and its GPU meter runs
  round the engine's frame (`Engine.meter`).
- `?ride=<ride id>` (a test switch): your pawn on that ride (`/town?ride=riding-chirp`).
- Tests: `packages/app/test/world-engine.test.ts` (Dec 8: "nothing piles up off the screen", "the game's own pictures share pages",
  "a world's blocks found by where they stand"), `packages/app/test/town-table-games.test.ts`;
  `e2e/town-street-render.spec.ts` ("/town (Dec 7: the world engine, everyone's …", "the world engine's taps", "the world engine
  lets go of what it made", "the world engine can't start: …"). Since Dec 7 every town spec runs on the engine.



## The module map, who owns what, and a full-size map or a dungeon

`packages/app/src/world/` knows nothing about the town. A world is data (`types.ts`):

- **ground**: a grid of squares, a color a square (light and dark), seams drawn in the shader; it may wrap east-west.
- **blocks**: closed boxes. A footprint, a height, a picture or a plain color for each wall, roof faces, a lid. A block is seen
  from outside only (no floor, no inside faces) and is whole or not there: every block has all its walls, so any block can be left
  out on its own and its neighbors still stand closed.
- **sprites**: things standing still (trees, lamps, benches): camera-facing rectangles of pixel art, alpha-tested; their
  see-through pixels blended.
- **figures**: sprites that move (players, bots, bosses). The game sets where each stands and which picture it shows, each frame.
- **lights**: the hour's light and fog; lit windows and lamps at dusk and night.
- **weather**: snow, one GPU particle system. `setSnow` makes it (a load-time call); `snowShow(share)` shows a share of its flakes
  with one uniform, so a storm can build with nothing made again (the token maze's blizzard, Dec 19).

| File | What it is |
| --- | --- |
| `world/types.ts` | The world as data. |
| `world/blocks.ts` | Pure: every block's walls, roof and lid as triangles by chunk, the sprites and lights one mesh a kind, each block's bounds, and the near side's rule (`nearSide`). No Three.js. |
| `world/lens.ts` | Pure: the camera's numbers (height, pitch, distance back, focal length, lens center) as a view and a projection; a world point to the screen and a screen point to the ground. |
| `world/pen.ts` | The ordered layer (Dec 9, `Engine.pen()`): a world seen from inside (a room) drawn far to near as textured rectangles and triangles, taking a 2D canvas's calls. No Three.js, and no canvas or context of its own: the engine's. |
| `world/engine.ts` | Three.js: the renderer, the chunks, the sprites, the figures, the light, the sky, the snow. Loaded only with the town page. |
| `town/world-town.ts` | The town as a world: built from `street.ts`, `boxes.ts`, `world.ts` and the baked pictures. |
| `town/engine3d.ts` | The town screen's side: feeds the engine the camera and the figures each frame, answers taps. |
| `town/tables3d.ts`, `town/table-games.ts` | The park's chess tables: boards and pieces built once, a game's moves written only when they happen. |

### Who owns what

- **The engine owns** drawing: the depth buffer, clipping at the near plane, frustum culling by chunk, the static geometry (merged
  once at load into one mesh a chunk and atlas page), the light and fog, the snow, and the projection (a world point to the screen,
  a tap to the ground).
- **The game owns** everything else: the map, who walks where, the chase camera's numbers (`turn.ts`, `feel.ts`, `zoom-steps.ts`),
  taps and keys, cards, chat. Each frame it hands the engine the camera and where the figures stand. Nothing else changes per frame.

### How a full-size map or a dungeon plugs in

It is other data for the same engine. Static geometry is already cut into chunks (`WorldData.chunk` squares a side), each culled
on its own. A bigger map streams by chunk: build a chunk's mesh when the camera comes near it and drop it when it's far, and load
its atlas page the same way (the town's baked pages are already filed by district). A dungeon is blocks with `fill` on and a ceiling
for a roof, with its own lights. Neither needs engine changes beyond the loader that decides which chunks are in.


## Rooms on the engine (from "Inside a shop")

**Rooms on the engine (Dec 9, Eric: "Every single thing should be built on the new engine in the entire open world ... Why would we run
them both in tandem ever?"):** a room's frame is drawn by the world engine itself: its ordered layer (`world/pen.ts`, `Engine.pen()`), on
the town's own canvas (`canvas.town-canvas`) and the engine's one WebGL context. The page has no other WebGL context, and the room's own
canvas (`canvas.town-shop-canvas`, `data-engine="3d"`, `data-backend="webgl"`) has no context at all: it takes the taps and carries what
tests read (`data-you`, `data-ready`, its size).
- **The frame:** every picture (the ceiling, the floor's squares as triangles, the walls' strips, each piece, figure, light, tag and
  bubble) is a textured rectangle or triangle sent to the GPU in the order the room draws it, far to near; a lobby frame is about 270
  pictures in 6 draw calls. `g` in `ShopRoom.tsx` and in every scene (`FxDraw.g`) is a `Pen`: the 2D canvas's calls a room uses, so room
  code is written as before. What a room may not use (the pen names it once in the console and `__shopPen().missed` lists it): shadows,
  patterns, filters, a clip that isn't a rectangle square to the screen, a `Path2D` without its words (`pathOf`). A canvas drawn on again
  after it was first shown needs `pen.touch(canvas)` (Birdie's flap board).
- **One engine, one loop at a time:** inside, the street's loop is paused (as before) and the room's own loop draws through the engine;
  the static world isn't drawn. The pen's raw drawing leaves the context's state unknown to Three.js, which is told after each of the
  pen's frames (`renderer.resetState()`); the pen sets everything it reads as its frame begins. A room's pictures leave the GPU as the
  room goes (`pen.release()`), and the canvas is the street's size again (`Engine.fit()`).
- **Opened straight into a building** (the last spot, back from a tower floor): the engine is made with no world (`startBare3D`,
  `new Engine(canvas, null, …)`; Town.tsx `roomReady`) and draws the room; as you walk out the street's world goes into the same
  engine under its card (`Engine.setWorld`, `startTown3D`'s `bare`). In by the door: the street's engine draws the room.
- **The door's zoom** is a transform on the town's canvas: it comes off under the black as the room shows (Town.tsx `doorZoomed`) and is
  put back, still under the black, for the zoom out. A tower floor's zoom into the board is the same canvas's.
- **A picture of the screen** (Folio's crumple, `shops/snap.ts`): a WebGL canvas keeps its pixels only until they're shown, so whoever
  copies the canvas calls `freshen(canvas)` first and copies before yielding.
- **Nothing shifts against the 2D room** (the A/B of Dec 9, `claude/rooms-ab`): every floor square is laid by itself, as `back-gl.ts`
  laid it (the 2D canvas's own way, two far squares to a block, moved the floor by up to 10 px); a picture thinner than a pixel one way
  (a staff wall seen edge on) is drawn a pixel thick and as much fainter, as the 2D canvas's smoothing showed it; words square to the
  screen (signs, tags) are made at their own size on the screen's pixels, at their place to a quarter of a pixel, and put down pixel for
  pixel, so they're as sharp at 1 pixel a pixel as at 2; the claw cabinet is drawn live (its kept pictures, painted again in place, went
  stale on the GPU: a canvas painted again needs `pen.touch`). A picture square to the screen has its edges put on whole pixels by the pen
  before the GPU sees them, as the 2D canvas rounds them (a half goes on to the next pixel; pen.ts `EDGES`): a GPU first rounds a corner
  to a sixteenth of a pixel or so, which drew a picture whose edge was just past a pixel's middle one pixel early (three keepers' name
  tags sat a pixel left or up).
- **A context lost while you stand in a room:** the pen makes its GPU things again as the context is back and the room's pictures go up
  again with its next frame; no reload. The street's own rule refills its pages (`e2e/town-street-render.spec.ts`, the lost-context test).
- **Edges:** the engine's context has no smoothing of its own (MSAA cost a third of the frame rate on a software GPU, measured Dec 9):
  a shape's edge (the plain pawn, a shadow, a ring, a rope) is feathered over one screen pixel in its own triangles; a picture's edge is
  its own pixels'. On a software GPU (headless Chromium, CI) a room draws at about half the 2D canvas's rate (30 fps against 60 in the
  lobby): the CPU fills WebGL's pixels there.
- **Without the town's engine** (the tower tutorial's lobby, the hidden room's dev preview) a room draws on its own canvas with a 2D
  context as before: the Nov 11 kept back, `back-gl.ts`, the counter's and the claw cabinet's kept pictures are that path's alone.
- Hooks: `__shopPen()` (rectangles, triangles, draw calls, pages, `missed`), `__shopPixels(x, y, w, h)` (the room's pixels now, either
  way); `__shopStill()` says `gl` true, `backTris` 0 and the floor's triangles as `glTris`. Guard: `e2e/shop.spec.ts`, "?fps in a room
  …: the room is drawn by the engine's GPU layer, never on a 2D canvas" (one WebGL context on the page, the town canvas's; none on the
  room's canvas); `e2e/town-street-render.spec.ts`, "a room is drawn by the engine's own renderer on every way in" (in by the door, out,
  back in, opened straight in, out as the street loads into the same engine, in again: one WebGL context throughout, the street drawn
  after each room). [2026-12-09-rooms-on-engine.md](../decisions/2026-12-09-rooms-on-engine.md).

**Frame rate inside (Nov 11; since Dec 9 only where a room draws without the engine):** the room keeps its back (ceiling, what's past the walls, the floor and the one-frame plans that come first) as one picture while the camera rests (`drawBack`, `__shopStill()`): the floor is laid every frame as some hundreds of clipped, stretched triangles, the costliest drawing of a room's frame (headless, CPU slowed 4x: 20 fps with it, 60 without). The second frame the view is the same (camX, camY, the zoom, the claw's close-in, the canvas size) the back is copied as drawn; while it stays, one copy draws it. The camera's follow spring now settles exactly (within 1e-4 of a square) so a resting view stays the same. A moving view draws as before (walking in a room is still about the floor's cost: the next step if it matters). [2026-11-11-town-room-perf.md](../decisions/2026-11-11-town-room-perf.md). **Walking (Nov 11):** the back is drawn by WebGL (`shops/back-gl.ts`): the ceiling's picture, a cave's rock, the day outside and the floor (its picture with the still plans, uploaded once; each frame one mesh, two triangles a square, through the room's `P`) into one opaque picture, copied onto the canvas in one `drawImage` where the back was, so the pools, figures and darks blend with it as before. No WebGL or a lost context: the 2D way (`drawBack2d`). `?back=2d` (anyone's) draws it the 2D way, to compare with `?report` on a phone. Hooks: `__shopStill()` adds `gl`, `backTris` (2D floor triangles in the last back: 0 with WebGL) and `glTris`; `__shopBackDiff()` draws the back both ways and compares; `__shopBench(n, true)` times a draw with the view moving. Scripts: `scripts/perf-room.mjs`, `scripts/stills-room.mjs`. Headless can't show its speed (no GPU: WebGL is software there). [2026-11-11-room-smooth.md](../decisions/2026-11-11-room-smooth.md). **Going in (Nov 11, Eric: "just make it take an extra second"):** while the town zooms on the door the room's pictures are painted at most `SHOP_FEEL.loadSliceMs` (4 ms) a frame (`shops/load-slice.ts`), the rest once it's black; the black lifts once the room has drawn `warmFrames` (3) frames, `warmMaxMs` (1 s) at the most, so their first-time costs are under it. Measure with `scripts/door-room.mjs`.

## Rules for a frame that outlived the old renderer

- **V8's shapes (Dec 6, [decision](../decisions/2026-12-06-town-stutter.md)):** a scratch point the frame writes into is made by
  `newPt` / `newXY` (camera.ts) or `newPose` (world.ts), classes, never an object literal: every `{ x, y, … }` literal shares V8's shape
  with the app's JSX (`<rect x="4" …/>`), whose strings make `x` and `y` box every fraction stored. And public class fields are built
  as written (vite.config.ts `esbuild.supported`): lowered for es2020, the old renderer's classes were slow dictionaries.
  Measure with `scripts/town-stutter.mjs` (Eric's walk at 1360 x 948, the CPU slowed: GC, allocation, our JS a frame, the report).
- **Nothing in the page moves in a frame (Dec 6, round 3, [decision](../decisions/2026-12-06-town-stutter-round3.md)):** every frame an
  element moved made Chromium rework the page's composited layers (its Layerize), whatever the CSS. So the edge chips are drawn on one
  canvas the box's size, first in `.town-overlay`, made once and never moved (`.town-chips`; `drawChips`, again only in a frame where a
  chip moves, turns, comes or goes; each place's chip drawn once, `chipArtFor`; the look in `CHIP_LOOK`), and your dot on the small map is
  drawn on the map's own canvas over its picture (drawn once a size), on the large map on a see-through canvas over its portraits
  (`MapDot`, its look in `DOT_LOOK`). A tap on a chip is hit-tested by the town's canvas (`chipAt`: the ring's circle; a press there is
  the chip's, no look round or walk; a mouse over one shows a hand); for the keyboard and screen readers each chip shown has a button
  ("Go to …") in `.town-chip-list`, out of sight and never moved. Tests read the chips and the dot through `__townChips().shown` and
  `__townMapDot(big)`. A new thing over the world that follows it each frame is drawn too, never an element moved
  (`scripts/town-overlay-stills.mjs replica=1`: the drawing beside the old elements, pixel by pixel).
- **A picture's pixels are painted the first time it's drawn** (Nov 10; `houses/kit.ts` `paint`), so a paint function must not lean on
  anything that changes after the call; `test/town-paint-lazy.test.ts` checks every picture.

## Frame-rate pill (`?fps`)
`/town?fps` shows anyone, until the public opening (Eric, Oct 30: no admin needed, the site is behind Cloudflare Access), a pill in the world's top-right corner, "60 fps · 16.7 ms · 2D": frames over the last second and their mean time, text set twice a second from plain counters in the frame loop, then the drawing's backend ("· WebGL" in the street town; added by town.css from `data-backend`, so the pill's text stays the numbers). Without `?fps` there is none. `?crowd=N` is anyone's too (only that device draws the pawns). Since Nov 11 the count is shared (`FpsCount`, `FPS` in `frame-report.ts`): the town's frames and a room's both tick it, so inside a building it reads the room (before, it stood still on the town's last reading there, and its first two readings out divided the frames from before you went in by the whole visit: Eric's "42-44 inside, 2-4 going out", Nov 11). A hidden tab restarts it; the black between the town and a room doesn't (that wait is real).
`?fps`, `?report` and `?crowd=N` are read once as the page opens (`TOWN_ASKED`, test-switches.ts), so a later replaceState can't lose them; they apply as the town opens.

**The town doubled (Nov 29, phase 4, job D; [decision](../decisions/2026-11-29-town-doubled.md); `town/plan.ts`):** every module reads the plan through `PLAN`, and the world's width and depth are apart (`camera.ts` `TOWN_W`, `TOWN_D`; a view spans the width at most, so a town wider than the reach ends its view at the rim). `?towndouble` (a test switch, `town/test-plan.ts`; only in a build that baked it, `TOWN_DOUBLED=1`: the e2e's, never a deploy's) is the test plan, `doublePlan`: the town twice, side by side (108 x 54). The second half: districts `<id>-2`, the same rows (the same seeds), lots, props, tables and Colosseum ring one width east, its art under its own names (`boxes.ts` `twinBox`, `<id>@2`), stored apart by the bake (`bakeTown(out, level, true)`); its homes are buildings only (a home is its boss's: no second boss, name or chip). A player's doubled town is 56 files, 23.4 M pixels, 2.21 MB (today's: 36, 14.3, 1.30).
**Measured (a player's town, today's → doubled; five runs each, taken in turn, medians; one walk: the promenade, South Street, Seam Avenue, Fountain Street, the park; four passes in all, their spread in brackets):** our frame 10.7 → 11.5 ms on the slowed phone, +7% (+2 to +7%), and 2.9 → 3.1 on a computer, +7% (+5 to +12%): DESIGN.md's bar is 10%, so inside it on the phone and about at it on a computer. What grew is placing and sorting (2.67 → 3.21, 0.76 → 0.91): today's town, 54 across, is narrower than the camera's reach across (58 to 66), so a frame plans at most the town once round (134 boxes, 726 things); a wider town fills the reach (142 and 778; a computer's 158 and 860, of 376 and 2,037), and by the grid's rule (not measured past twice the size) no more however big it grows. The tap to the first frame: 2.22 → 2.07 s on a computer (the same, every pass); 4.15 → 5.07 s on the slowed phone, +22% (+16 to +26%): over the bar. From the plan's start 20 of the 24 districts are within reach (35 squares each way of 108), so the card waits for 56 files, 2.16 MB (today 36, 1.30). By the loader's rule (not measured) that is as far as it grows: a still bigger town adds a far copy a district.
The second half's park tables (12 to 23) aren't shared: the server takes 0 to 11. Tests: `town-doubled.test.ts`, `e2e/town-street-load.spec.ts` ("the town doubled"), `@perf` "Chess Town doubled".
## Frame report (`?report`, Nov 11)
`/town?report`, a drawing switch (ops.md, "Test switches"): from your first move, every frame for 30 s (or until **Done** on the pill at the top) is recorded in typed arrays made once (`town/frame-report.ts`; `REC` null without it, so the marks in `Town.tsx` and `engine3d.ts` are null checks): its time, the time of each part (logic, camera, sky, ground, placing and sorting, buildings, props, bosses, you, other players, lights, labels, WebGL submit, chips, minimap, and wherever they happen new pictures painted, sight lines and texture uploads; the rest is "outside our code": the browser, the GPU, garbage collection), and what was happening (walking, turning and how fast, zoom, pictures painted, uploads, an atlas reset, a long gap). Then one panel the size of the box to screenshot (`frame-report-panel.ts`): device, fps median / 5th / 1st percentile, the mean and worst ms a part, all and split by walk / turn / load, where the most time went, the worst 10 frames, and (Nov 26) the uploads by source ("Uploads by source: glow 1145 · bubble 3": each picture
named where it's made, `upName`, only with `?report`; a reason after it: "redrawn", "after a lost context", "its page started again";
"other W×H" for one not named). The chat does no per-frame work. `?report=S` (Nov 26; 5 to 300 seconds, else 30: `reportMs`) records S s
instead: the night guard asks for 120, as its roam outlasts 30 s at a CI runner's 4 fps (the town's steps are capped at 0.1 s, so a slow
frame rate stretches every walk), and checks the run still records as it presses Done. Hook `__townReport()`; tests `packages/app/test/town-frame-report.test.ts`, `e2e/town-street-render.spec.ts`.
**After the card (Dec 9; [decision](../decisions/2026-12-09-back-to-tower-card.md)):** with `?report`, each loading card's going
(the street's, or a building's opened straight into) starts a watch of its own (`CardWatch`, frame-report.ts): its longest 5 frames
and how many went over 50 ms in the next `AFTER_CARD_MS` (10 s), and every shader program the page linked after it (`watchPrograms`
wraps `linkProgram`, only with `?report`). The panel's "After the card" lines (the last two cards; `data-tfr-after-programs`) and
`__townReport().cards`. On Windows a program's first use compiles HLSL (ANGLE on D3D11): a software GPU never shows that stall.
**The GPU meter (Dec 6; [decision](../decisions/2026-12-06-town-gpu-meter.md)):** with `?report` only, `GpuGauge` (`frame-report.ts`, the engine's `meter`, handed over through `REC`) sets a fence after each frame and reads it at the next frame's start without waiting, and where the browser offers `EXT_disjoint_timer_query_webgl2` times each frame on the GPU (at most 4 queries in flight, a disjoint's results dropped). The panel's line: "GPU N ms a frame · busy at the next frame P%" (or "GPU time not offered · busy at the next frame P%": one short line, a phone's panel being at its full height, Dec 7; `data-tfr-gpu-busy`). `scripts/town-render-pass.mjs` takes `dpr=` and reports `gpu` per run.
**Waiting vs stalls (Nov 27; [decision](../decisions/2026-11-27-town-hitches-2.md)):** the panel splits "outside our code" into **waiting for the screen** (idle until the next refresh) and **stalls** (past it), worked out at the summary (`splitParts`), and adds the browser's long animation frames (`watchLongFrames`: other scripts by what ran them, style and layout; Chrome and Edge). **A busy town:** newcomers' tags are painted between frames (`queueTags`, an idle callback; one new tag a frame at most), chat lines render once (TownChat's `lineEls`). `@perf` "Chess Town busy": 55 others and a line every 250 ms against an empty town. **Squeezed:** a mouse device's box under `narrowAspect` (0.45) pauses under "Make the window wider to keep playing" (e2e `town-desktop.spec.ts`, "squeezed too narrow").
**Rooms (Nov 11):** a room's own loop (`shops/ShopRoom.tsx`) records into the same run, its parts under the town's names (ceiling and what's past the walls: sky; floor: ground; sorting: placing; pieces and the fight's set: props; you, the boss, everyone else; glows and darks: lights; tags and bubbles: labels; the card: chips), each frame marked "in a room"; from a home's Go in until the room's black lifts the frames are "going in", from Go out until the town's zoom ends "going out" (`REC.door`, set by `TownScreen`). Two columns more: **Room** and **In/out** (Walk, Turn and Load are the town's own frames); a room's first frame is recorded with the wait before it (the room's art painting behind the black on a first visit), not dropped as a pause. The pill's seconds come from the recorder (`FrameRec.onSec`), so they count on inside a room too (Nov 11: they were set by the town's loop alone, and Eric saw the report "pausing" as he went in). Tests: the same unit file, "rooms, and going in and out"; `e2e/shop.spec.ts`, "?fps in a room" and "a room's report records while walking".
**The loading screen (Nov 11; [decision](../decisions/2026-11-11-town-loading.md)):** the street town opens on "Loading Chess Town…"
(`.town-loading`, the boss loading card's look, its bar real progress; under the bar, what's loading (Nov 14, Eric: "what happened to it
showing what it's downloading?"; Dec 8: "make it a smoother load bar and add more lines of what's actually being loaded";
[decision](../decisions/2026-12-08-town-load-bar.md)): `town/load-steps.ts` lists the load's pieces in order (`LOAD_3D`), each a real step with its line ("Loading Meadow Street West…", "Writing the name tags…", "Sending the pictures to the graphics
card…", "Compiling the walls and roofs…", "Drawing the first view…": about 45 in a 3D load) and its weight on the bar from its measured
time (`f.loadWeights`); a piece that knows how far it is moves the bar inside its share. The newest line shows under the three before it,
faded (`f.loadLinesShown`), the card a fixed size. The bar eases on the compositor (CSS transition), only up, full only when the town is
drawn. Each line and its time: `__townPaint().loadSteps`. `Town.tsx` `loadTown`, `LoadBar`, `f.loadSliceMs`). It loads every picture (baked, below) and starts the engine with them
(`startTown3D`); the frames start once the first is ready. The town's 2D pictures are made in memory (`paint.ts` `art2d`): uploading a
GPU canvas waits for the GPU. Hooks: `__townPaint()`'s `loading`, `loadMs`, `loadSteps`. Test: `e2e/town-street-load.spec.ts` ("the
town's loading screen…"). Every glow is baked whatever the sky (Nov 26: `paint-jobs.ts` `glowPixels`, `GLOW_GAP`).
**Baked by the build, loaded as files (Nov 28, phase 1; decisions: [the bake](../decisions/2026-11-28-town-bake.md), [the load](../decisions/2026-11-28-town-load-baked.md), [no painting on the device](../decisions/2026-11-28-town-no-device-painting.md)):**
the pictures' list is its own module, `town/pictures.ts` (`townWants`), and `npm run build` paints it in Node (`scripts/bake-town.ts`, `town/bake.ts`, `town/paint-jobs.ts`; by
hand `npx tsx scripts/bake-town.ts`, which prints each file's cost) into `/town-pictures/`: a PNG a district's page (phase 4, below; until Nov 29 a page a home, a street's row, the park…) and a
sidekick's frames (`.player` / `.admin` what one town alone draws), `manifest.<hash>.json` (`town/manifest.ts`), `order.json`. (Dec 18: the bake also
holds the west gate's holiday dress, a second pass over the dressed town's list that keeps only the names the plain one lacks, out of the loading
order; [dungeon-gate.md](dungeon-gate.md).) The
pages are packed (`paint.ts` `ATLAS`: 2048 px, 2 px padding, a picture over 1024 px alone; `keep-pictures.ts` `packPictures`). The
sidekicks' frames (phase 1c) are cut from their sheets (`town/sidekicks/<name>.png`, `scripts/bake-sidekicks.ts`), each a padded picture of its own,
`sidekick:<sheet>:<animation>#<frame>`, by the sheet's name in `SIDEKICK_SHEETS` (so Rivet, whose art's id is another, shows in an admin's town).
**Every visit loads them, and nothing else can make them** (`town/baked.ts`, `loadTown`): the manifest by the name the build hands the app
(`__TOWN_PICTURES__`), its town's pages fetched (`town/baked-files.ts`), decoded off the main thread, checked to hold every
picture the town draws (`world-town.ts` `listed`), the chips' faces cut from them (`TownLooks.takeFaces`), then handed to the engine, which lets the
decoded copies go once they're on the GPU. **A lost context:** the loading card comes back up, the files are fetched again and put back
(`restoreTown3D`, `Town3D.refill`), then it draws.
**No time caps:** the labels' fonts, the pawns' crate items and the rides are each waited for until in or failed; only nothing arriving for `stallMs`
(15 s, the page showing) ends a wait (`settledOrStalled`; said once, `reportTownLate`, `TOWN_LOAD_LATE`). **A file that fails** is asked for again twice
(`TOWN_PICTURES.retryMs`); then, or with no byte for `stallMs`, the box says "The town didn't load. Please retry." with Retry, said once
(`reportBakedFallback`, `TOWN_BAKED_FALLBACK`): never a half town. The service worker keeps the files across versions (`sw-template.js` `TOWN_FILE`). Home
fetches them when idle (`fetchTownAhead`: by the names the build hands it, `__TOWN_PAGES__`; only while home shows no queue; once its worker answers the
page; each file once a page; not on `saveData` or `homeFetchNotOn`'s slow connections). The dev server bakes when the town first asks. Measured (phase
1c, a player's town on the slowed phone, before → after): the tap to the first frame 4.9 to 5.2 s → 4.0 to 5.2 s, a first visit as a later one; our frame 15.0 → 15.0 ms; decoded pages 144.5 MB → 0, canvases 57.6 → 54.2 MB, textures 251.7 MB as before (454 → 306 MB in all). Hooks: `__townPaint().pictures`
(`baked`, `files`, `bytes`), `__townPictureSum()`. Tests: `town-bake.test.ts`, `town-baked.test.ts`, `sw-versions.test.ts`, `e2e/town-street-load.spec.ts`
("the town loads the build's baked pictures…", "home fetches…"), `e2e/perf.spec.ts` ("a first visit and a second…").
**Warm before it shows (Nov 28; [decision](../decisions/2026-11-28-town-load-smooth.md)):** no time cap (Eric, Nov 28: "load the town first so it
doesn't lag"). The street: `Town3D.warmUp`; a room: frames under the card until they settle (`loadWarmSmoothMs`, `loadWarmSettled`,
`loadWarmMaxFrames`). Test: `@perf` "Chess Town busy" (you ride the Chirp: its first walk uploads nothing).

**One roof painting a building (Nov 28, phase 3; [decision](../decisions/2026-11-28-town-roofs-one-texture.md)):** each roof face is painted once
(`box-draw.ts` `roofCuts`: a flat face at its one step, the others at the base; a building's faces on one sheet, `roof:<box>/0`); the engine
shades it by its light. Test: `town-kit.test.ts` ("one roof painting a building…").
**By district (Nov 29, phase 4, job B; [decision](../decisions/2026-11-29-town-districts-bake.md); `town/districts.ts`):** `street-plan.json`
`districts` names 12 pieces of the plan (every square in exactly one). The bake files a picture under the one district that draws it
(`pictures.ts` `Want.at`), or under `common` when several do, as for the sidekicks (a page each). A district's pictures are one full page
(`full.<district>`; what only a player's or an admin's town draws there, a page of its own), so adding a building usually changes its
district's file and no other. Each comes again at half size on the district's far copies (`far.<district>`): no town loads those since the old
renderer went (it loaded by district; the engine loads the whole town once). Manifest: `manifest.ts`. Tests: `town-bake.test.ts`.

## Tests

The engine's guards are named with what they guard above. Unit: `packages/app/test/world-engine.test.ts`; e2e: `e2e/town-street-render.spec.ts`,
`e2e/shop.spec.ts` ("?fps in a room …"), `e2e/problems.spec.ts` ("the town on a device without WebGL 2 …").

- **The street town's specs run on WebGL** (Nov 6; town-street, town-rows, town-fixed, town-controls, once each): their pixel reads
  work because a WebGL canvas's `getContext("2d")` gives the last frame's pixels under the test switches (Town.tsx's `shim`).
  Headless WebGL is software (SwiftShader, about 14 to 20 fps), so their timeouts are longer. Today's town's `?gl=1` and its
  CI jobs are retired.
