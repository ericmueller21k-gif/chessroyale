# Performance hunt: the town square (perf-town, Dec 3)

Brief: `notes/briefs/perf-hunt.md`. Lane: the town square (canvas, sprites, effects, chat floats, the frame loop, `render.ts`) and the
doors in and out of it.

## How it was measured

`scripts/perf-town.mjs` (on each perf-town branch): headless Chromium, an iPhone 13 (390 x 844, its touch and pixel ratio), main at
`0a3ca68d`, built as a deploy builds it, `wrangler dev` with the test switches. Four rounds, each: home at rest (10 s), the town at rest at
its start square (10 s), the town walking a fixed route with `__townWalk` (10 s), then out by Back and Leave and home at rest again (10 s).
The CPU slowed 4x (CDP) for every window; the town loads at full speed. Medians of the four. Then one round under V8's sampling profiler
on an unminified build (`profile=1`) and one under a Chrome trace (`trace=1`) to rank the causes.

**Read the frame rate with care.** Headless Chromium draws WebGL in software (SwiftShader, in the GPU process, which the 4x slowdown
doesn't touch). The main thread waits about 75 ms a frame in `Commit` for it, so the town shows 13 to 14 fps here whatever our code does.
On a phone the GPU does that part. **The number that is ours is the JS a frame** (`scriptMsPerFrame`, and `__townBench`: the draw alone,
30 times at the still camera); before and after numbers for each fix are those.

## The table (medians of four, CPU 4x)

| | home before | town at rest | town walking | home after leaving |
|---|---|---|---|---|
| frames / s (headless, software GL) | 59.9 | 13.8 | 13.0 | 59.4 |
| frame p50 / p95 (ms) | 16.7 / 16.8 | 66.7 / 83.4 | 83.2 / 100 | 16.7 / 16.8 |
| long tasks (> 50 ms) in 10 s | 0 | 139 (software GL) | 132 (software GL) | 0 |
| layouts / s | 0.1 | **0** | 3.4 | 0.1 |
| style recalcs / s | **60.2** | **0** | 12.5 | **59.7** |
| our JS ms / s | 9.4 | 154 | 164 | 10.3 |
| **our JS ms / frame** | 0.16 | **11.2** | **12.6** | 0.17 |
| the draw alone (`__townBench`, ms) | | **6.42** | | |
| JS heap (MB) | 14.8 | 43.6 | 39.5 | 24.7 |
| DOM nodes (live and detached) | 449 | 3,441 | 3,461 | 807 |
| workers | 1 | 1 | 1 | 2 |

## Where our frame goes (V8 profile, ms a frame at 4x, inclusive)

At rest (117 frames): the town's frame 16.0, of which the draw 15.0: the things (homes, props, people) 9.0 (the boxes' plans **2.6**,
the props 2.8 with the park tables' boards 2.0, sprites 0.8), the ground 2.0 (the squares' projection 0.6, their fills 0.7, the clip 0.6),
the horizon haze **1.45** (ten round-joined strokes along the rim), the GL submit 1.2 plus 0.7 of `bufferSubData`. The world's logic
(bots, bosses, walkers) about 1. Garbage collection 0.13.

Walking (109 frames): the frame 17.3, the draw 16.4: the things 8.3 (the boxes' plans **2.8**, the props 1.5, the walls' strips 1.2,
roofs 0.7), the ground 2.3, the haze 1.15, the GL submit 1.1, the edge chips 0.8.

## Ranked causes

1. **The camera's own work done again while it stands still (the town at rest).** At rest the camera is exactly still (`__townCam`'s
   focus, zoom, heading and lens the same for every frame once it settles, checked over 30 frames 3 s and 10 s in), yet every frame works
   out again everything that depends only on it: the boxes' plans (2.6 ms, the largest single part of the frame), the ground squares'
   projection and sort (0.6), the haze's rim strokes (1.45, tessellated again), the table boards' 9 x 9 grids (part of 2.0). Same inputs,
   same outputs: reusing them is the same pixels by construction. Rest is where players stand to chat, watch a table, read a card.
   - **PR 1 (perf-town-1): the boxes' plans kept while the view's numbers and your sight lines are unchanged.** Expected: about 2.5 ms
     of the rest frame's 11 to 16 at 4x (15 to 20%); walking unchanged.
   - Left, the same cause, smaller: the ground's projection and sort (about 0.6 ms at 4x, 5% of the rest frame; its key needs the sky's
     mist too, which drifts with the hour) and the haze's ten round-joined strokes (1.45 ms; reusing them means keeping the GL layer's
     triangles, a deeper change in paint-gl.ts). Not done; the director's call.
2. **The frame allocates, mostly V8's boxed numbers.** A sampled allocation profile (unminified build, at rest, 4x) reads about 375 KB a
   frame at rest and 550 walking: the park tables' `paintBoard` 45 KB, `proj` 35, the ground's row scan 25, the GL layer's `drawImage`
   and `fillRect` 18 and 17. Most of it is doubles boxed as they're passed into calls or stored into a point's fields (`proj` alone
   allocates about 40 bytes a call in a bare Node loop), which V8 does whatever the code. The cost is small: the young generation's
   collections take 14 ms in 10 s at rest at 4x (0.14% of the main thread, a pause of about 5 ms at 4x each, three in 10 s).
   - **Tried and dropped (perf-town-2):** `paintBoard`'s closure and four arrays per slab face, and a live game's `filter` + `sort`, made
     allocation-free: 378 → 348 KB a frame (−8%), no measurable time. Not worth 40 lines (Eric, Oct 14: simple beats flashy). The real
     lever would be points as typed arrays across camera.ts, boxes.ts and render.ts: a wide change for a GC that costs little; not
     proposed.
3. **Walking: no single cause.** The frame's cost is spread over a dozen parts, none over about 2.8 ms at 4x (the boxes' plans, the
   ground, the haze, the props, the GL submit). Earlier phases (Nov 27 to 29) already batch, grid and cache this path. Nothing found
   here that a same-pixels change would cut by much; not pursued.
4. **The door out leaves Chrome's SVG documents behind** (the dressed pawns' layers, `you-look.ts svgImg`): 6 to 7 documents and about
   380 DOM nodes and 0.5 MB a visit, never released after a GC (2, 9, 15, 21 documents over three visits). It's Chrome's image memory
   cache holding a `data:` SVG's document (a bare page shows the same: 10 SVG images dropped and collected leave 18 documents), bounded
   by that cache, not our JS. A `blob:` URL revoked after decode halves it, no more. Not worth a PR; noted.
   - The first visit also keeps about 12.7 MB after leaving (11.3 MB home, GC'd, 24.0 after): the town's kept pictures for a quick
     second visit (Nov 23, by design), not a leak; later visits add 0.5 to 0.8 MB (the SVG documents above).
5. **Layout in the town: none at rest** (0 layouts, 0 style recalcs a second): the boss battle's 61-a-second problem isn't here. Walking:
   3.4 layouts and 12.5 recalcs a second from the edge chips' transforms (1.3 and 17 ms a second at 4x): already only written when a
   chip moves 0.3 px. Nothing to fix.
6. **Workers:** one in the town (Stockfish's end as it opens, by design); two on home after leaving (home warms its engine again).

## For other lanes (not mine)

- **Home at rest restyles 60 times a second** (60.2 recalcs/s, 0.1 layouts/s, 24 ms/s at 4x): a CSS animation on home (perf-battle's
  lane: home). Same before and after a town visit.

## For Eric (a quality call, not taken)

- On a 120 Hz Android phone Chrome runs `requestAnimationFrame` at 120 a second, so the town draws twice the frames of a 60 Hz phone
  (iPhones' Safari holds 60). A cap at 60 would halve the town's cost there, at the price of 120 Hz smoothness. Not done: it changes the
  timing. Listed in case Eric sees the town hot or slow on an Android.

## Fixes (each its own branch from main, numbers in `notes/pr-body-perf-town-<n>.md`)

- [ ] perf-town-2: dropped (above, cause 2).
- [x] perf-town-1 (`claude/perf-town-1`, pushed): the buildings' plans kept while the camera stands still. 1.3 to 1.9 ms a draw → 0.01;
  our JS a frame at rest 13.2 → 11.6 ms at 4x, 3.29 → 2.65 at 1x; walking unchanged; 0 differences in 429 fresh-against-kept checks.
  `notes/pr-body-perf-town-1.md`.
