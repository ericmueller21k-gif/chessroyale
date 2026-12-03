# Performance hunt (Eric, Dec 3): find and fix, quality unchanged

Eric: "the Boss 61 times a second thing is big, that's the shit we need to find, the code optimization for the town, the boss battles,
where things can be refactored to be optimized for performance without suffering on quality."
Starting point: the app audit (`git show origin/review/fable-app:review.md`, issue 4 and 6; probes `layouts.cjs`, `session.cjs` on that
branch): a boss battle at rest lays the page out 61 times a second (183 layouts in 3 s, about 10% of a desktop core, est. 40% of a
phone's) with only the pawn's bob running; up to six engine workers stay alive after a battle.

Two helpers, Opus high (rendering and animation), each in its own lane:
- **perf-battle**: the boss battle and every match screen (raid, tower floor, 50 v 50, 1 v 1, Squads), home and the queue.
- **perf-town**: the town square (canvas, sprites, effects, chat floats, the frame loop, `render.ts`), and the doors in and out of it.

## How
1. **Measure first, on a phone's budget:** Playwright at 390 x 844, CPU slowed 4x (CDP `Emulation.setCPUThrottlingRate`), a Chrome
   trace (`Tracing.start` with devtools.timeline) of 10 s at rest and 10 s in play for each screen. Count: layouts, style recalcs,
   long tasks (> 50 ms), scripting ms per second, paint and composite, frame times (p50/p95), JS heap, live workers. Write the table.
2. **Rank causes by cost** and find each one's root (which component, which effect, which CSS property forces layout, which per-frame
   allocation). Typical suspects: an animation on a layout property (top/left/width/height/margin) instead of transform/opacity; a
   `setInterval`/rAF re-rendering a whole screen; reading layout (getBoundingClientRect, offsetWidth) inside a frame loop; a context
   or store update re-rendering `App()` (2,737 lines) on every message; box-shadow/filter animations; per-frame allocations in the town.
3. **Fix, one PR per cause**, each smallest-first: the measured gain, before and after, in the PR body. Quality unchanged is the rule:
   the same pixels (stills before/after with the frames scripts: `npm run frames:boss`, `frames:powers`, `frames:character`, and the
   town's), the same timing, the same behavior. Where a change would cost a pixel or a beat, stop and list it for Eric instead.
4. Respect docs/rules/eric.md (the town's frame-rate guard: medians of four runs against main for anything on the frame loop) and
   `.claude/LESSONS.md`. Add a check that guards each fix's gain where it's cheap (a layout count at rest in an existing `@perf` spec,
   not a new spec file).
Lane: targeted per PR (light where it's CSS only). Branches `claude/perf-<lane>-<n>`. Write a findings file
`notes/perf-<lane>.md` on claude/director-notes first (the table and the ranked list), then the fixes; `notes/pr-body-perf-<lane>-<n>.md`
per PR. Don't open PRs; the director does. Report in 5 lines after the findings and after each PR. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).
