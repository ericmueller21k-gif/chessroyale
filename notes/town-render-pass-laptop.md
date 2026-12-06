# The render pass (#1311) on laptop windows (Dec 6, after the PR body was written)

The director asked for Eric's laptop on battery: 1360 x 948 and 1440 x 900 at device pixel ratio 2, CPU 2x and 4x. One pair each
(main 1a32cef9, then #1311), taken in turn, `scripts/town-render-pass.mjs device=computer w=… h=… dpr=2 rate=…`, by day. One pair is
noisy (this machine drifts about 20% over an hour): read these as a direction.

| Window, CPU | Our frame, main → #1311 (ms) | Placing and sorting | The ground | fps p50 (software GPU) |
|---|---|---|---|---|
| 1360 x 948, 2x | 8.80 → 7.89 | 2.15 → 1.83 | 1.49 → 1.16 | 4.3 → 4.3 |
| 1360 x 948, 4x | 19.13 → 15.43 | 4.96 → 3.24 | 3.01 → 2.16 | 3.8 → 3.8 |
| 1440 x 900, 2x | 8.56 → 8.77 | 2.22 → 2.18 | 1.39 → 1.13 | 4.3 → 4.3 |
| 1440 x 900, 4x | 18.70 → 16.38 | 4.72 → 3.91 | 3.14 → 2.17 | 3.5 → 3.8 |

At DPR 2 this runner's software GPU takes 220 to 236 ms a frame (one trace each: 236.2 → 219.5 ms, 1360 x 948 at 4x), so it sets the
frame rate here at about 4 fps. The pixel-change switches on the same window (1360 x 948, DPR 2, CPU 4x, #1311's build, one trace each):
`?msaa=0` 219.5 → 120.9 ms of GPU a frame (3.8 → 5.8 fps), `?dpr=1.5` → 120.9 ms (6.1 fps). On a real laptop GPU the share is
different, but multisampling and the pixel count are the GPU's biggest costs at DPR 2 (about 2720 x 1896 pixels, four samples each).

For the structural job: our frame's biggest parts on the laptop window at 4x are still placing and sorting (3.2 to 3.9 ms) and the
ground (2.2), then the drawing parts' vertex work (from the CPU profile: `emitPoly` and `flush`, about 3 ms of an 18 ms frame on the
slowed phone before #1311). So of section 2's items, indexed quads and a smaller vertex (item 2) and the box planner's rework (with the
closed blocks of notes/pr-body-town-solid-buildings.md) matter most; the analytic ground (item 4) matters only if a real GPU's profile
shows the ground's vertices; one canvas (item 1) saves about 1 ms of the slowed phone's frame and the compositor's blend of one layer.
