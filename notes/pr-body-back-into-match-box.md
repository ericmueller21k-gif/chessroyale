Test: back into a match measures the board in one step

**What changed:** `e2e/back-into-match.spec.ts` only. Players see no change.

**Cause:** the test measured the board with a locator's `boundingBox()`, which finds the board and then measures it. When the 50 v 50
swapped one screen for the next in between, the box came back null and the test failed (2 of about 36 local runs, on a computer).

**Fix:** `boxOf` waits for the board and measures it in one step inside the page. All five reads of this kind in the spec use it.

**Proof:** a bare page that swaps its board all the time and is never without one: the old read was null 500 times of 500, the new one was
right 500 of 500. With no swapping, both were right 500 of 500. The whole spec twice, phone and computer: 18 passed, 2 skipped, no retries.

**Changed checks (old → new):** none. Every check compares the same boxes, to the same pixel; only how they're read changed.

**Lane:** light (one spec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUncX2MrXkdj2Ninx
