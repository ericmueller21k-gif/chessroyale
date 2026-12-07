# boss-side.spec's key-size test keeps its way in (Dec 7, 2026)

**Asked:** the pipeline audit's N1 said to reach the battle and the result screen in "every key size (Eric, Dec 5)" without
playing a battle. Eric approved a change to that guard test (Dec 7: "go ahead with the boss test fix").

**Found:** no battle is played. The test already resigns, and the result shows 0.1 s later. A local run of the whole spec took
1,225 s of test time, 613 s of it in the 42 key-size tests. Each one takes 2.5 s for the page and START, 4.8 s for the boss's intro,
2 s for the battle's sizes, 2.9 s for his attack on the result and 2 s for the result's sizes. Stockfish runs as the judge in every
solo battle, and `brain=stockfish` only skips Maia's loading step.

**Call: no change.** Every step left is part of the screen the test measures:
- Skipping the intro with a new test switch would save about 4.8 s a test. But the boss's entrance line would be gone at `play`, and
  that line counts toward "no sideways scroll".
- His attack has to end before the result looks the way the test describes.
- `settled()` waits for 300 ms of stillness, so it can't beat the fixed 400 ms settle.

If speed matters more than that line's coverage, the intro switch is the lever. It needs Eric's OK, because it changes what the
guard test sees.
