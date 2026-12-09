# The tower lobby runs at ~40 fps on Eric's iPhone; the street is smooth (Dec 9)

Model Opus, effort high (rendering and frame timing; a guess here costs Eric another evening).

## Eric's words (verbatim)
"I'm testing on my phone on the developer URL, and it just doesn't feel right. And I just ran a test, and sure enough, And yet when I
run out from the battle tower into the town, it's smooth. So again, I ask, what the fuck is going on? Like, seriously, what is wrong with
the code inside the fucking battle tower room?"

## His report (notes/assets/room-fps/eric-iphone-report.jpg on claude/director-notes)
Safari 27 on iPhone, ratio 3 (drawn 2), 856x1458 px, ~48 Hz, in the tower lobby (straight in, the room's 2D canvas; "GPU: not
measured (no WebGL frames in the run)"). 40 fps median, 31 at the 1st percentile, 82% of frames over 20 ms. A frame: our code 0.4 ms
(Props 0.4, Other players 0.3, Ground 0.2), stalls outside our code 3.6 ms (worst 17), waiting for the screen 20 ms. Whole frame 24 ms.
After the card: no shaders, 0 ride frames. So it is NOT our JavaScript and NOT the lag fixed last night. The street (WebGL, world engine)
is smooth on the same phone.

## The job
1. Find out, from the code, everything the tower lobby does each frame and each layer the page composites while you're in it:
   - the room's 2D canvas (ShopRoom, tower-scene, side-walls, the room's fx): per-frame shadowBlur, filter, globalCompositeOperation,
     gradients or patterns made per frame, canvas resizes (`.width =`), getImageData, full-canvas redraws, smoothing at drawn 2;
   - Safari's 2D canvas raster is deferred to its GPU process, so heavy draws cost time "outside our code";
   - whether the street's WebGL canvas (world engine) or anything else stays in the page's layers under the room (hidden but still
     composited, CSS filters, backdrop-filter, will-change, big fixed layers);
   - how many requestAnimationFrame loops run in the room (his PC trace showed about 13 callbacks a frame).
2. Measure the room's real frame cost against the street's on the same machine (Chromium with a trace: the GPU process and raster
   time, not only our JS; WebKit too if it can be run here without reinstalling Playwright). Find what makes the room miss refreshes.
3. Fix the cause (CLAUDE.md: simplest, least code). Target: the tower lobby at the screen's full rate on Eric's iPhone, as the street.
   If only moving the room onto the world engine's WebGL would get there, stop and report that with numbers before building it.
4. Prove it: before and after numbers for the lobby on a phone-size page at drawn 2 (frame times, raster or GPU time per frame), and
   add one check to an existing spec (no new spec file) that fails before and passes after.

Branch: claude/room-fps from main. Push work in progress at each real step. When done: PR body in notes/pr-body.md (short: what
changed, player-visible, checks old -> new, the numbers), one still if anything changes on screen, send_message the director, stop.
Report the cause to the director the moment you have it, before fixing.
