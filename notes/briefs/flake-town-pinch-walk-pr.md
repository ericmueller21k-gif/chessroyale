# A pinch on a busy page never walks you (town-controls flake at :599)

The flake (PR #1274's run, town-controls.spec.ts:599 "no finger of a pinch walks you", 22,25 → 22,26) is a real touch bug. The browser
hands over a pinch's two downs as two events, as a phone does. On a busy page a frame can run between them. The hold-to-run check in that
frame counted from the first finger's touch time, which the late page saw as long past the 180 ms hold, so it ran you a square before the
second finger was handled. That run also took away the first-time hint for good.

## What changed
- `town/press.ts`: the frame's hold check counts from the first frame that saw the press (at most a frame later when the page keeps up),
  so input queued behind it is handled first. `pinched(at)`: a second finger stamped before the hold time makes a run that only the frame
  started one pinch all along. `unsure()`: such a run, not yet confirmed by the finger's own times.
- `town/Town.tsx`: that pinch takes the run back (`Walker.standOn`, `world.ts`: you stand where the press began); the first-time hint
  ignores an unsure run. A second finger after a real hold still ends the run as letting go does (decision note).
- Docs: `docs/decisions/2026-12-05-town-pinch-walk.md`, `docs/areas/town-square.md` (pinch bullet), the story in
  `docs/history/lessons.md`, the Nov 14 bullet in `.claude/LESSONS.md` extended.

**Player-visible:** none in normal play (a hold-to-run starts at most one frame later). On a busy phone a pinch no longer runs you a
square and no longer loses the hint. No new text.

## Changed checks (old → new)
- `town-controls.test.ts` "a press held still past the hold time is a run": a first frame `hold(1000)` added before the same checks.
- "judged on the touch's own times (Nov 14)": a frame-made run now needs the hold time of frames after the first frame that sees the press
  (`hold(1400)` → true became `hold(1400)`, then `hold(1400 + HOLD)` → true); "a real hold" gets its first frame too. Outcomes unchanged.
- "no rotation while running": a first frame `hold(0)` added; also asserts it runs.
- New unit tests: "a pinch on a busy page (Dec 5)" and "one pinch all along (Dec 5)" (pinched, unsure, `Walker.standOn`).
- `e2e/town-controls.spec.ts:514`: one more pinch on a busy page (first finger stamped 400 ms back, second 5 ms after it), before the
  unchanged "no finger of a pinch walks you" check. Nothing removed or loosened.

## Tests
Local, on CI's Chromium 141: the old code with the new step failed 3 of 3, with CI's error. With the fix, the test passed 10 of 10
(`--repeat-each 10 --workers 2 --retries 0`). In the busy-page emulations the old code walked you in every run (5 of 5, the e2e step's
3 included); with the fix, 0 of 24 pinches moved you. Unit tests (42) and the typecheck pass.

**Lane:** targeted (touch input in the town). CI runs the town area's specs (`node e2e/ci-select.mjs`: town-controls plus 27 more).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu9qK9wDNaQ57pku5V
