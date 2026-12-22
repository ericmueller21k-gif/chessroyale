**What was wrong:** the app, not only the test. His board layer (`TigerLayer`) set a timer for the flight's start and drew itself again then, but by the `now` its parent had given it, which was from before the start. The flight waited for the your-turn screen's next draw, every 200 ms.

**Player-visible change:** the balloon leaves the pump on time. In one measured run each, the flight came on screen 414 ms after the release before the fix and 234 ms after it (230 is the design). No layout, size or text change, so no key-sizes sheet.

**The fix:** the layer reads its own clock. Its landing and rings get the same fix.

**Forced cases (phone, one run each)**

| Case | Before | After |
|---|---|---|
| The screen's 200 ms timer held, frames still drawn | flight never drawn | drawn at 223 ms |
| Main thread blocked through the whole flight | never drawn | never drawn; the test excuses it |
| Main thread blocked for part of it (300 ms) | drawn | drawn |
| Flight's element unmarked on a drawing page | not run | the test fails, as it should |

The failing CI try left no trace, so which case it was isn't proved. By the timing, a stall of a little over 300 ms could hide the flight before the fix; now it takes one that covers all of it.

**Tests:** the three changed phone tests, 20 runs each: 60 of 60 before, 60 of 60 after (the flake never came up here on its own). The put test, 3 phone and 3 desktop runs: 6 of 6 after (only its desktop check changed). Typecheck and Babur's 42 unit tests pass.

**Checks changed in `e2e/tiger.spec.ts`** (none guards an Eric rule). Each now also passes if one stretch with no frame drawn covers the whole beat, 50 ms either side (`expectBeat`, the Dec 13 rule), and a failure lists the stretches:
- the release: seen → seen, or nothing drawn through its 330 ms
- the flight: over 3 looks → the same, or nothing drawn through its 520 ms
- the landing: over 3 looks → the same, or its 790 ms
- his piece under the puff: seen → the same, or its 270 ms
- his cheer: seen → the same, or its 720 ms
- the pop: seen → the same, or its 400 ms; his wince: seen → the same, or its 780 ms
- the limp balloon (computer): seen → the same, or its 380 ms
- the rings going out: seen → the same, or their 400 ms

**New:** `packages/app/test/tiger-layer.test.ts` draws the layer once and lets only its own timers run; it fails on the old code.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt7Nh8jUpHdaTGDfrf
