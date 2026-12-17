# The town's GPU meter (Dec 6, 2026)

Eric (Dec 6): "i honestly care most about this town not being laggy any more its a joke"; the lag is on his laptop on battery. Before
anyone changes a pixel for the GPU, `/town?report` now says whether the GPU is a limit there (the town engine plan's PR 0).

- **What changed:** with `?report` only, a fence after each frame, read at the next frame's start without waiting (`getSyncParameter`):
  the share of frames the GPU was still drawing as the next began. Where the browser offers `EXT_disjoint_timer_query_webgl2`, a timer
  query around each frame gives GPU ms. One line on the panel. `scripts/town-render-pass.mjs` takes `dpr=` (the same lines as
  `claude/town-engine-walls`, so the two merge cleanly) and reports each run's `gpu`.
- **Calls made:** one fence at a time and at most 4 timer queries in flight (a slow GPU never piles them up); every available result is
  dropped on a disjoint; counted only while the run records; after a lost context whatever was in flight is forgotten, never counted
  (`isSync`/`isQuery`). The gauge lives on the recorder (`REC.gpu`), so without `?report` the painter's two calls are a null check each.
- **Read it with care:** "still busy" depends on when the browser flushes; a high share with low GPU ms points at the browser's own
  compositing, a high share with high GPU ms at our drawing. Headless (SwiftShader) here offers no timer and finishes each frame before the next (0% busy over 109 frames in the still): it proves
  only the wiring.
