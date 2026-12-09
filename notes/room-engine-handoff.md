# Room fps on Eric's iPhone: handoff (Dec 9)

Brief: `notes/briefs/room-fps-iphone.md` on `claude/director-notes`. Branch `claude/room-fps` (from main 2c627616). Nothing fixed yet; no app code changed.

## What the report says (eric-iphone-report.jpg)
Tower lobby: our JS 0.4 ms, main-thread stalls 3.6 ms, "waiting for the screen" 20 ms, frames ~24-25 ms (40 fps). 24-25 ms is three
120 Hz vsyncs: the page's rendering update is late for the 60 Hz slot, so it lands on the next ProMotion tick. Our thread is idle; the
time goes in Safari's GPU process. The street (WebGL) is smooth on the same phone.

## The likely cause (hypothesis, strong; not yet proven on WebKit, which isn't installed here)
On Apple platforms Safari's "accelerated" 2D canvas is an IOSurface-backed CoreGraphics context, rasterized on the CPU in the GPU
process at the frame's flush. So every 2D draw is CPU raster outside our code. The room redraws its whole 2D canvas every frame
(ShopRoom.tsx `draw`, ~line 4535), even standing still. Measured in Chromium (phone project, iPhone 13, drawn 2, 780x1224 canvas),
one lobby frame standing still:
- 263 drawImage, 235 save/restore, 232 `transform` (skewed draws), 2 "lighter" composites.
- ~1.76 M device px drawn a frame (~1.84 canvases): the kept back (`still`) copied whole (955k px), 6 glow pools 64x64 scaled up with
  `lighter` + alpha (194k px), the side walls 88 skewed strips (153k px), the staff walls (added today, b150baac) 144 skewed strips,
  figures, signs.
- The wall strips are side-walls.ts `drawFace`: each strip is save + skew transform + drawImage + restore (side walls 72 strips a wall,
  staff walls 24 strips a row x 3 rows x 2 walls). Skewed/non-axis-aligned image draws are CoreGraphics' slow general path.
- `__shopBench`: 7-9 ms a still draw, 25 ms a moving draw in Chromium's CPU path here (a slow container; proportions matter).
- Chromium itself held 60 fps in the room (its canvas is GPU-raster via Skia), which is why PCs look fine and the iPhone doesn't.
Also: the room canvas is created with alpha (default `getContext("2d")`, ShopRoom.tsx:989) and sits over the town's WebGL canvas,
which stays visible under it (`.town-inside .town-canvas` isn't hidden; only chips are): two full-screen layers blended each frame.
Cheap to fix (`{ alpha: false }` and/or `visibility: hidden` on the town canvas while inside) but probably not the main cost.

## Fix options, simplest first (none built)
1. Stop redrawing what doesn't change: while the view rests, fold the walls (and other still things) into the kept back once, and
   draw only what moves. Standing still would be ~1 copy + a few figures. Walking still redraws everything.
2. Cut the strip count (72 -> ~12 a side wall, 24 -> ~4 a staff row; skew error is sub-pixel when the wall is short on screen), drop
   the per-strip save/restore (setTransform directly), `{ alpha: false }`, hide the town canvas inside.
3. The real fix the brief allows only with numbers first: draw the room on WebGL (back-gl.ts already draws the floor there; the walls
   are textured quads, figures are sprites) or on the world engine. That makes the room cost like the street. Report before building.

## Tools
- `notes/room-fps-probe.spec.ts`: drop into `e2e/`, run `E2E_REUSE=1 npx playwright test e2e/<it> --project phone --trace off` against
  a local `npx wrangler dev --port 8788 ... --var TEST_SWITCHES:1` after `TOWN_DOUBLED=1 npm run build`. It needs
  `test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } })` (the pinned headless shell isn't installed). It counts
  the room canvas's 2D calls and areas per frame, writes CDP traces (street, room) and one frame's draw list. Note: its "area/frame
  (screens)" printout divides by the CSS viewport; divide device px by 780x1224 instead (the corrected figure is above).
- To prove on WebKit-like cost, compare `__shopBench` with Chromium `--disable-accelerated-2d-canvas` (CPU raster, close to CG).
