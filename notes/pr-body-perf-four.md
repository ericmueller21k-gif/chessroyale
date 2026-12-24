# Sawyer's frame test times his first saw cut again

The slow-phone test for Sawyer (`@perf`, not run by CI) failed every time: his first saw cut never came in the turn it timed. The test was out of date, not his power. Since Dec 13 no boss uses another power just before, during or just after his ultimate, so after his board saw begins the cut waits. The test still expected it one turn later.

The cut now has a battle of its own, without the board saw, where it comes on turn 3 (a turn later when no edge fits).

**Player-visible changes:** none. Only `e2e/perf.spec.ts` changes.

**Changed checks (old → new)**
- "his first saw cut came": looked for in the battle with the board saw → in a battle of its own. The test fails if it doesn't come by turn 6.
- The limits are the same: 95th percentile frame under 50 ms, late frames under 15%, for the split, the board saw and the cut.

**Tests:** typecheck. The test passed 3 times out of 3 on the final code: the cut's 95th percentile frame 16.8 ms, 2 to 3% late. I watched one run's timeline: the banner, his saw and the groove all play inside the time measured.

**Lane:** light (one test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYpNBKRkUssxUL881
