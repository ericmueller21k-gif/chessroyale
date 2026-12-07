## boss-side.spec: the key-size test keeps its way in (the audit's N1)

**What changed:** a decision note only (`docs/decisions/2026-12-07-boss-side-way-in.md`). No test or app code changed.

**Why there's no change:** the audit said each boss in "every key size (Eric, Dec 5)" plays a Stockfish battle to its result screen.
It doesn't. The test resigns at once (`match.resign()`), and the result shows 0.1 s later. Timed one step at a time (local, both
projects, 2 workers), each of the 42 tests takes about 15 s:
- the page and START: 2.5 s
- the boss's intro until `play`: 4.8 s
- the battle at each key size (400 ms settle each): 2 s
- the resign: 0.1 s
- his attack on the result, which must end first: 2.9 s
- the result at each key size: 2 s

Stockfish is the judge in every solo battle (`runner.prefetch`), whatever the brain. `brain=stockfish` makes the way in faster,
because it skips Maia's loading step.

**Time:** boss-side.spec locally, before: 94 passed, 8 skipped, 1,225 s of test time (613 s in the key-size tests), 11.6 min wall.
After: the same, since nothing changed.

**The one real lever (not taken, needs Eric's OK):** a test switch that skips the boss's intro would save about 4.8 s a test, or
about 200 s of the spec's 1,225 locally. But at `play` the boss's entrance line is often still up (Folio's, for about 1 s), and it
counts toward "no sideways scroll", so the guard test would see a different screen.

**boss-bar.spec +33% (one look, no fix):** same 14 playable bosses on Dec 3 and Dec 7, and the spec is unchanged since Dec 2.
Locally its 45 tests take about 4 s (the bar) and 7 s (the bar's words) each, waiting on the intro and the speech, with no outlier.
The growth isn't in the spec or the boss count. It is likely runner or shard load, or a slower shared app path, and CI's per-test
times from Dec 3 would be needed to say which.

**Checks changed:** none.
