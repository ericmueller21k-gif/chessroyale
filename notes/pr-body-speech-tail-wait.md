**What changed:** one test, `e2e/boss-select.spec.ts` "the speech tail points at the picked boss's mouth…". Nothing in the game.

**Why:** main's run on bd6cef37 passed it only on the retry. A boss says one line when he's tapped. On a slow machine his figure is drawn after that line is over, and the test then measured a bubble that was gone.

**Changed check (old → new):** tap once, wait for the figure, measure → the same, measured in one step, and tapped again if his line was already over. The rule stays the same: the tail's tip within 24 px of his mouth, for Ginger and Hollow, on a phone and a computer.

**Proof:** with the figure's file held for 12 s, the old test fails with GitHub's exact error on both, and the new one passes on both. Without the hold it passes on both.

Lane: light (a test only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
