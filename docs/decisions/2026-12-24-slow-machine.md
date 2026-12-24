# A test machine far too slow is let go early, and a cut shard keeps its record (Dec 24, 2026)

On #1785 one shard ran on a machine four times too slow: its build took 223 s, its tests four times their usual time, and GitHub cut it at 60 minutes. It had 14 failed
tests by then, yet the run's page said "No test failed". The bloat sweep measured it: one shard of 6,131 since Dec 21, and 6,273 other builds took 43 s, 69 at most.

- **The build step is cut at 2 minutes.** No test has run by then, so nothing is hidden, and the red step names the reason. The one re-run gets another machine.
- **The shard's record is written after every test** and kept when the shard is cut, so its failed tests are on the run's page and stay listed after a re-run.
- **The page no longer says "No test failed"** over a cut shard.
- **Not changed:** the 60-minute limit (a good shard took 46), the retries, which tests run.
