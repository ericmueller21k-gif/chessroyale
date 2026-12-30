**Chandy on a slow phone: the game is no slower; the test's result follows the machine**

Docs only: three lines in `docs/areas/bosses.md`. No player-visible change, no new text, no check changed. Lane: light.

**Main 6bf5d5bf passes 3 of 3 here at the test's own 4x**, so the director's failure did not reproduce. Late frames (limit 15%):
beam 3, 3, 4%; scope-in 5, 5, 4%; Dodge's beams 1, 4, 3%; the kill 2, 1, 3%; your mate's opening 4, 4, 9%; the win beat 2, 1, 1%.

**Three builds on this one machine, Dodge's beams.** 6x and 8x are scratch copies of the test, not committed:

| Build | 4x | 6x | 8x |
|---|---|---|---|
| 3b34cc679 (Nov 16, his first) | | 23, 21, 11, 20% | |
| 605b68d1b (Dec 24, his last fix) | 3% | 16, 19, 20, 15% | 60, 59% |
| main 6bf5d5bf | 1, 4, 3% | 14, 27, 20, 15, 30, 15, 21, 20% | 70, 70% |

The averages at 6x are 19, 18 and 20%. No merge made him slower, so there was nothing to bisect. The share climbs steeply with speed: a machine
about 1.5 times slower than this one sits at or just over the 15% limit and passes or fails by luck.

**What a frame costs (trace, 8x, main and Dec 24 alike):** the Boss screen redraws every frame for every boss, then the browser commits its layers.
The longest tasks are style and layout; the dock's words trying their sizes is a small part of it. None of it is Chandy's alone, so nothing was changed.

**Ninja and Turtle:** the champions' test passes. Four battles each without its retries, late frames: God King 4, 5, 0, 0%; Ninja 6, 20, 1, 4%;
Turtle 1, 8, 12, 0%. Each has a run about as clean as his. Four battles are too few to rule out a small extra cost.

**Limits of this:** this machine's Chromium is 159, not the one Playwright 1.56.1 pins, so its numbers may differ from the director's for that reason too.

**Proposal (not done; the director's call):** set the slowdown by the machine instead of a fixed 4x. Time a fixed loop at full speed, then choose the
rate that makes it take the same time everywhere (here 4e7 steps take 17.8 ms, so 4x should be about 71 ms; two readings
at 4x gave 76 and 114, so it needs the median of many). Every limit stays as it is. It needs a try on
the director's machine first. Comparing with a quiet turn doesn't work: that stays at 0 to 3% late at 6x, where the beams are at 20%.

**Checks:** typecheck passes. The app's, server's and core's unit tests pass; `ci-select.test.ts` failed once on my uncommitted scratch specs and
passes with them removed. The e2e fast check is left to the PR's run.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzvDrKgjes7k41nYR
