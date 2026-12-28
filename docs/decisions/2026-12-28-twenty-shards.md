# Full browser test runs use 20 machines (Dec 28, 2026)

Eric, Dec 21: "make sure 40 machines are always being put to use". The Dec 28 bloat sweep measured full runs since Dec 24: on 15
machines the slowest one took a median of 36.6 minutes, and every merge waits for it.

- `MAX_SHARDS` in `e2e/ci-select.mjs` goes from 15 to 20. The planner then gives each machine about 21 minutes of work instead of
  28, so the slowest should end at about 28 minutes.
- The same tests run. The cost is five more setups a run, about 2% more machine time.
- A pull request that needs only some specs still uses as few machines as they need, now up to 20.
- One file can't be split, and two language files are estimated at a little over an even share, so the planner's test now allows
  the longest file alone.
- **Call made (director):** 20 rather than more, because two full runs then fill the 40 machines, and only 6 of the last 61 full runs
  had a machine wait more than two minutes. If waits grow, put it back to 15 in that one line.
