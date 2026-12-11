# The town's lost-context-while-loading test: triggered by the card, not by frames (Dec 11, 2026)

- **What happened:** `e2e/town-street-render.spec.ts`, "the WebGL context lost while the town loads", passed only on its retry in PR #1349's run.
  It lost the context on the first animation frame where the card said "Loading" with the bar past 15%. With the files cached and CI's
  frames about 100 ms apart, that window could open and close between two frames, so the load ended undisturbed (`lostAt` null).
- **The call:** the trigger is now a MutationObserver on the loading card, run on every write of its line and bar. The loader waits on the
  fonts with "Loading the fonts…" shown at 31%, so the "Loading" step is always seen. The checks after the loss are unchanged.
- **Proof:** the old trigger, its frames 100 ms apart, failed 1 run in 5. The new one passed 10 of 10, and 10 of 10 again with every frame
  on the page 100 ms apart.
