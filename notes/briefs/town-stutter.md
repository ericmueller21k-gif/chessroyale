# The town stutters on Eric's laptop on battery (Dec 6)

Eric, Dec 6: "I know it's the battery ... I'm at 90% and I'm not on like efficient mode or anything. So I'm sure there's something in the
code that's sloppy." "I did run past Folio, trust me it's nothing to do with the buildings." Snow is not it (he tested before).

His two frame reports (`/town?report`, Edge 158, Windows, 1360 x 948, ratio 1, WebGL, ~60 Hz):
- **On battery, walking the street by Folio's Folded House:** 60 fps median, 5th % 30, 1st % 30; 13% of frames over 20 ms, 5% over 33 ms.
  Ours per frame (All): Town logic 0.3, Ground 2.1, Placing & sorting 1.3, Buildings 2.2, Props 1.2, Lights & tint 0.9, Other players 0.3,
  the rest under 0.3; **Stalls outside our code 2.1 (worst 18)**; Waiting for the screen 7.3. Whole frame 19 (worst 50). **All 10 worst
  frames: "Stall 14 to 18 ms", walking** (one missed refresh each). "Between frames: 7 made, 7 uploaded (20 ms)".
- **Plugged in, the open square:** 60 / 60 / 59, 0% over 20 ms. Ours about 3.5 ms (Ground 0.8, Buildings 0.8, Placing 0.5); stalls 0.0.

## Job
Find why frames stall on a laptop on battery, and fix the cause in our code.
1. Reproduce: Playwright Chromium at 1360 x 948, the town at `/town?report`, the same walk past Folio's Folded House, with CPU throttling
   (CDP `Emulation.setCPUThrottlingRate` 2 and 3, as battery clocks) and without. Read `__townReport()` and the frame report's rows.
2. Find the stalls: record a Chrome trace (CDP Tracing, with `disabled-by-default-v8.gc` and `devtools.timeline`) of the walk and look
   for major/minor GC, long tasks, and the GPU side. Count JS heap growth per second while walking (allocation per frame in the frame
   loop: Ground, Placing & sorting, Buildings, Props, Lights). Eric suspects sloppy code; prove or disprove with numbers.
3. Fix the cause (allocations in the frame loop, redundant per-frame work), the simplest change that removes it (CLAUDE.md: simple beats
   flashy). No visual change.
4. Prove it: the same walk before and after, throttled and not: fps percentiles, % frames over 20 ms, heap growth per second, the
   frame report's rows. Run the town's `@perf` specs (`npx playwright test --grep @perf --project phone` for the town ones).
Read `docs/areas/` for the town (its page names the frame report and the perf specs) and `.claude/LESSONS.md` first.

## Output
Branch `claude/town-stutter` from main; push at each real step. Lane: targeted (the frame loop changes, so frame rate is measured).
Write the PR body (cause found with its numbers, the fix, before/after table, checks changed old → new) to `docs/ideas/town-stutter-pr.md`
on your branch. Commit messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`.
