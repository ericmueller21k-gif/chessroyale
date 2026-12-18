# The run checks wait in drawn time (Dec 18, 2026)

`e2e/town-controls.spec.ts`, "a run steers" (phone), flaked on PR #1477's run: "no run 1 from 36,28 (at 12,28)", after 10 s. At 12,28
the pawn had already run 30 squares, to the run's end at the park, so it did run. Your square is written only in a drawn frame, and the
pawn moves by the clock. The page drew nothing for about 10 s just as the run began. Playwright's timer runs outside the page, so it gave
up at 10 s, and the error's own read of your square waited for the page to come back, by which time one frame had put you at the end.
Blocking the page for 11 s at the press gives the same message with the old wait. It didn't happen in 10 local runs.

**Change (test only):** `ranOn` (all five of the spec's run checks) counts its 10 s in drawn time. Each gap between frames counts for
at most a second, and there is no wall-clock limit beyond the test's own. A page that draws gets the same 10 s as before. The same call
as a power's beat on a stalled page (2026-12-13-scene-stalls.md): the game can't show a run while the device draws nothing.
