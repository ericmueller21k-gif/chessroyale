Title: e2e rides: read the Dozer's and the train's walks each frame (main red, Dec 11: the rides test's 300 s timeout)

**The cause.** On main 8c636e3d (run 48752321158, shard 3), `town.spec.ts:1502` [phone] passed only on its retry. The failed try's
steps show where the 300 s went. The `page.evaluate` at :1746 (the Dozer's `heard`) ran for 181.6 s and never resolved. The page was
still answering 9 s before the end, so the renderer had not hung. That read polled every 15 ms on a timer and finished only after it
had seen you moving. The walker can finish the whole 360 ms walk across two frames (`Walker.update` takes up to 64 steps a frame).
On a slow software-GL runner, Chrome runs its frames back to back with no timer tick between them, so the poll never saw you move.
It waited forever, which made this a wait that could never be met. The game itself was fine: the next read (`walked to 24,29`) found
you already standing. This is not the idle-towns problem either: the test uses one page, so `e2e/helpers.ts` is unchanged.

**The proof** (a throwaway spec, not committed). It ran the Dozer's walk under a CDP CPU throttle and read each walk two ways at once:
- 15 ms timer poll (the old way): missed the whole walk in 1 of 10 walks at 12x, 1 of 30 at 6x and 1 of 30 at 20x.
- A read each frame, just after the town's frame: saw you moving with the loop playing (live 1) on every walk, 0 of 70 missed.
- The changed rides test: passed with `--repeat-each 2`. The typecheck is clean.

**The fix** (`e2e/town.spec.ts`, test only, no game code):
- The Dozer's `heard` reads each frame. Its rAF callback runs after the town's, and the town's frame steps you and starts the loop
  (`tick`, then `rideMoving`). So the frame where a step begins always shows you moving. A 10 s cap makes a miss fail its
  assertion instead of using up the test's 300 s. The timeout is unchanged.
- The train's `trainHeard` reads each frame too. It already had its 10 s cap.
- Before the measured walk, the test now waits for the Dozer's loop to decode, as the pogo's part already does. A loop not yet
  decoded would have failed "the loop plays as you ride" on a slow runner.

**Changed checks (old → new):** no assertion was removed or loosened. These are the changes:
- `heard`: a 15 ms timer poll with no end → a per-frame read with a 10 s cap. The same assertions read its result.
- `trainHeard`: a 15 ms timer poll → a per-frame read, with the same 10 s cap and the same assertion.
- Added: `the dozer's loop decoded` (poll, 5 s) before the measured walk.

`town.spec.ts` guards two of Eric's rules: the frame rate and tapping a home. The rides test guards neither, and neither guard changed.

**Player-visible changes:** none. **Lane:** targeted (test infrastructure). CI runs `town.spec.ts` and the smoke set.
Decision note: `docs/decisions/2026-12-11-rides-walk-reads-per-frame.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuiAWFZ5btwizokpRn
