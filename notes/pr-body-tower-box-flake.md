**The tutorials' box rule waits for a drawn frame**

**What changed:** `e2e/tutorial-box.ts` only, a test. Nothing in the game changes.

**What went wrong:** on main's run 51347143936 (shard 3, desktop) the rule failed once with `buy at 1536 x 730: null`, then passed on its retry. The narrator's box was never seen in a wrong place. The page answered nothing for 2.06 s, longer than the 1.5 s the rule gives a fault to come right, and its next answer was "nothing wrong". The trace in the report is the retry's: it stood still for 2.03 s too, but between two questions.

**The fix:** after each new window size the rule looks only at frames drawn since its last look, the first one at the new size. A fault still has 1.5 s to come right, but a stretch with no frame counts as a quarter second at most.

**What it checks is the same,** and it is a little stricter: the old rule could read the page before the new size was drawn.

**Proof, with main f3fe45352 in** (its new `settled` wait is kept, before this one):
- Every part's walk passes on phone and desktop, no retries: all 14, then the Boss Battle's and the tower's again after the note's last change.
- The page held still for 2 s as the window changes: passes, and is noted. A clean walk notes nothing.
- His box held off the screen: fails, `buy at 900 x 700: off the screen`.
- Before the merge, the same 2 s hold failed the old rule with CI's own words.

**Not found: why the page stood still.** Both times it was about 62 s after the page loaded, just as the window changed size, in the tower's lobby. It was that page alone: the other test on the machine ran on. 130 more walks on 20 of GitHub's machines, with CI's own Chromium, never did it (the longest hold was 0.89 s). This change stops a freeze failing the rule; it doesn't stop one happening. So a page that draws nothing for over 1 s, from the first window change on, is now noted on the run's page with the step, the size and the time since load, and the test still passes.

**Lane:** targeted (a shared test helper).

**Changed checks (old → new):** the box rule's wait at each size: any reading within 1.5 s of the clock → a reading of a newly drawn frame, within 1.5 s in which no stretch without a frame counts for more than 0.25 s.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh
