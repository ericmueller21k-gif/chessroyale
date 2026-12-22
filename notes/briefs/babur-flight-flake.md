# Babur's balloon test missed the flight once: find the cause, fix it there

`e2e/tiger.spec.ts:228` ("a forced balloon lands at the end of his turn as his pawn"), phone, was flaky once on PR #1655
(run 51035104954, shard 1, job 157571488765, head 164182c10): "the flight · Expected: > 3 · Received: 0" at line 274. It passed on
the retry. #1655 only changes the town's own pawn, so the cause is on main too.

What the director has read (check it, don't take it as settled):
- The first try has no trace. The one in e2e-report-shard-1 is the passing retry's: 455 looks, 36 of them in the flight (f4), then the
  landing from landPawn:0. On the failing try the pump's release WAS seen (the check before it passed) and the flight never was.
- The flight lasts 520 ms (`FLY_MS`). `TigerLayer` (`components/Tiger.tsx`) draws it only on a redraw between `flyAt` and `landAt`;
  `useWake` wakes it at those times. So a page that draws nothing for half a second skips it. That is one candidate, not a finding.
- Others to rule out in the code: `useWake` being reset or missing `flyAt` (its list changes on a redraw; `now` comes from the parent's
  draw, not from the layer's own); the landing square changing; the sampler's own loop stopping.
- `.claude/LESSONS.md`, "A beat skipped by a stalled page" (Dec 13), has the rules for this: `watchFrames` in `e2e/helpers.ts`, a missed
  beat excused only when a stretch with no frame covers its whole window, and the stretches named in the failure.

The job:
1. Decide which it is with evidence: force each candidate (a blocked main thread over the flight's window; a parent redraw just before
   `flyAt`) and see what the page and the test do.
2. If the app can skip the flight on a page that is drawing, that is the bug: fix it in the app, with a unit test.
3. If only a stalled page skips it, the test follows the Dec 13 rule, exactly as the other specs that use `watchFrames`. Nothing else
   loosened: a flight missing on a drawing page still fails. Look at the other short beats in this spec (landing, wince, limp balloon)
   for the same gap and treat them the same way.
4. Repeat the changed tests 20 times on the phone project (`--repeat-each 20 --trace off`), before and after; report both counts.

Out of scope: the pawn, the town, two-boards (open PRs: #1655, #1657, #1658, #1653). Aim for an hour.
Branch `claude/babur-flight-flake` from main. PR body at `notes/pr-body-babur-flight-flake.md` on `claude/director-notes`
(40 lines at most, the test checks changed listed old to new). Send the director the final sha.
Rules for every helper: `notes/briefs/rules-common.md`.
