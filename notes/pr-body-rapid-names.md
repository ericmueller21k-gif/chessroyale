## The 1 v 1's Rapid names test waits for the frame that draws each resize

Fixes a test that failed now and then: `e2e/ranked-1v1.spec.ts`, "on a phone at Rapid the names keep one size from the vote to 9:59, whole; …",
with "360 px: phrases that run out of their tile". Nothing changes for players.

**Cause:** the board takes its size in a ResizeObserver, which runs only inside a frame, before its paint. The test read straight after
`setViewportSize`, sometimes before any frame had run, and got the new window with the old board's words. Measured on main 07cfeff8:
- a read straight after a resize had the old board in 266 of 360 resizes; two frames later, in 0 of 360;
- of 1,159 painted frames, 0 had it. The app already measures and draws in the same frame, so it stays as it is.

**Fix:** `resizeDrawn` (in the spec) resizes, then waits two frames, so the first has run whole. The test uses it for its four tile sizes and its
four draw-row sizes. `settled` isn't used: with slow frames, reads 50 ms apart can agree before any frame has run.

**Checks changed (old → new):** none of the expectations, limits or sizes. Only the wait after each of this test's resizes: none → two frames.
No guard of `docs/rules/eric.md` is touched.

**Proof:** scratch copies of the old and new test, run together with frames slowed by painting (about 17 a second), 30 times each:
- old: 22 of 30 failed, all with phrases running out of their tile (21 at 360 px, 1 at 320 px);
- new: 30 of 30 passed.

The spec's own test at normal speed: 6 of 6. Typecheck passes.

Decision: `docs/decisions/2026-12-28-flake-rapid-names.md`. Lane: light (a test's wait).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs22CiaV9Wd2bm2SCD
