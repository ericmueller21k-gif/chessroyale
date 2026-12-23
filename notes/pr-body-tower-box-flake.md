**The tutorials' box rule waits for a drawn frame**

**What changed:** `e2e/tutorial-box.ts` only, a test. Nothing in the game changes.

**What went wrong:** on main's run 51347143936 (shard 3, desktop) the rule failed once with `buy at 1536 x 730: null`, then passed on its retry. The narrator's box was never seen in a wrong place. The page answered nothing for 2.06 s, longer than the 1.5 s the rule gives a fault to come right, and its next answer was "nothing wrong". The trace in the report is the retry's: it stood still for 2.03 s too, but between two questions.

**The fix:** after each new window size the rule looks only at frames drawn since its last look, the first one at the new size. A fault still has 1.5 s to come right, but a stretch with no frame counts as a quarter second at most.

**What it checks is the same,** and it is a little stricter: the old rule could read the page before the new size was drawn.

**Proof (desktop):**
- The page held still for 2 s as the window changes: the old rule fails with CI's words, the new one passes.
- His box held off the screen: the new rule fails 4 times of 4, the old one 3 of 4 (once it read too early).
- 10 clean runs of the tower's walk, 5 on phone and 5 on desktop, no retries. Every other part's walk passes once on each.

**Not found: why the page stood still.** Both times it was about 62 s after the page loaded, just as the window changed size, in the tower's lobby. It was that page alone: the other test on the machine ran on. It didn't happen in 12 runs here with the same timing, nor in the others, on a newer Chromium than CI's. No timer of the game's took more than 5 ms around then. This change stops it failing the rule; it doesn't stop it happening.

**With `claude/tutorial-kit-2`:** one conflict, two lines next to each other. Keep its `await settled(page);`, then this branch's `const fault = await lastingFault(page);` and the line after it, and drop the `expect.poll` line. Tried together: passes.

**Lane:** targeted (a shared test helper).

**Changed checks (old → new):** the box rule's wait at each size: any reading within 1.5 s of the clock → a reading of a newly drawn frame, within 1.5 s in which no stretch without a frame counts for more than 0.25 s.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh
