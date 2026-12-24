# CI: a machine far too slow is let go at the build, and a cut shard keeps its record

On #1785 one shard ran on a machine four times too slow. GitHub cut it at 60 minutes with 14 failed tests, and the run's page said "No test failed". Found by the Dec 24 bloat sweep.

**Player-visible changes:** none (test tools only).

- **The build step is cut at 2 minutes** (`e2e.yml`). It takes 43 s, 69 at most in 6,273 builds; the slow machine took 223 s. No test has run by then, so no failure is hidden.
- **A shard's record is written after every test** (`e2e/ci-summary.ts`) and kept when the shard is cut, so its failed tests show on the run's page, and stay listed after a re-run.
- **The page no longer says "No test failed"** over a cut shard: it says to read what failed and the shard's log first.

**Not changed:** the 60-minute limit, the retries, which tests run. **Changed test checks:** none.

**Tested here:** a small run killed half way leaves its record with the failed test, and the run's page lists it as "interrupted"; typecheck of e2e; the `ci-select` tests (58).
Not tested: GitHub's own cut at a time limit, which only a real slow machine shows.

Lane: tools. `e2e.yml` makes this PR run the whole suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
