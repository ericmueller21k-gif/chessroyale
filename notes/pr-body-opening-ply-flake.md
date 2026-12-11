# Main red: the opening's replay draws every ply (a step waits for its frame)

**Title:** The opening's replay: each ply drawn before the next

## What changed
Main's run 48786116042 passed `e2e/opening-animations.spec.ts:128` [desktop] only on a retry: the Random opening's fifth ply (e4e5)
never showed. **Players saw it too**, so the test's sampler was not at fault. `useReplay` (`packages/app/src/hooks.ts`) stepped
through the dealt plies on `setTimeout` (90 ms or more a step). Preact runs the effect that starts the next timer after a frame *or*
35 ms, whichever comes first, so on a page that draws no frame for about 125 ms a ply is committed and then replaced before any
frame draws it. A quiet local run already shows frame gaps of 90 to 163 ms during the replay, some with no long task at all.
- New `afterDrawn(ms, fn)` in `hooks.ts`: the step's wait starts in the next frame drawn (`requestAnimationFrame`), then `ms`. A
  hidden page draws no frames, so there it goes by the clock (also if the page is hidden mid-wait). `useReplay` uses it.
  The pace is unchanged apart from at most one frame per step.
- Reproduction (a scratch spec, not committed): the guard's sampler plus an init script that holds back the page's frames
  (`requestAnimationFrame`) for 150 ms in every 250 ms while timers run. **Main: 5 of 6 runs fail with the same error as CI**
  (1 or 2 plies missing). **Fix: all 16 runs show every ply.** (One of those 16 runs failed a later check, the settled
  placement, under the injected holds; its rerun passed 10/10.) Plain long-task or CPU-contention loads did not reproduce it.

## Player-visible changes
None you'd notice, except that a busy phone no longer skips a ply of the opening's replay. No new text.

## Checks changed (old → new)
None. The guard `e2e/opening-animations.spec.ts` (Eric's rule "the opening always plays out") is untouched.
New unit test `packages/app/test/replay-after-drawn.test.ts` (3): no step until a frame is drawn, cancel leaves nothing waiting,
and a hidden page steps by the clock.

## Tests
- Typecheck clean. The new unit test passes.
- Guard spec locally, unchanged, on the fix: 12/12 (Animations on and off, phone and desktop, 3 repeats each).
- Docs: decision `docs/decisions/2026-12-11-opening-ply-drawn.md`; `docs/areas/crowd.md` (+2 lines); a lesson in `.claude/LESSONS.md`
  and its story in `docs/history/lessons.md`.

Lane: targeted. `hooks.ts` is a shared foundation, so the PR's e2e runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrJ35xg3tVdyPYvq5q
