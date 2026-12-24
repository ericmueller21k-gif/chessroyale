# CI: town specs spread over the shards (Dec 24)

Read first: `notes/briefs/rules-common.md`; the bloat sweep `notes/pipeline-audit-2026-12-24.md` here (helper PR 3, sections C and D); `e2e/ci-select.mjs` and its tests; `docs/areas/ops.md`, "CI e2e".
Branch: `claude/ci-town-shards` from main. Tools only: nothing in the game changes.

`assign` in `e2e/ci-select.mjs` spreads the spec files over 15 shards by time only. On Dec 24 one shard held 2,306 s of town specs and six held none; in a shard with 700 s or more of
other town specs, a town spec runs about 17% slower and the rest 5% slower.
1. Check that claim on five main runs of your own choosing before building (read only, `gh api`). If it doesn't hold, stop and tell me.
2. Spread the heavy 3D specs (town, dungeon, shops' rooms: decide the set from what they draw, by a rule or from `e2e/areas.json`, not a typed list that goes stale) as evenly as the times
   are, without making the longest shard longer. Which specs run must not change: a test proves it (the same set in, the same set out, each once), for the full run and a small PR's.
3. Show the plan before and after for the full suite: seconds per shard, town seconds per shard.
4. Then answer from the numbers, without building: would 18 shards on main's full run help now, with 40 machines shared with the PRs?
Report the sha, `notes/pr-body-ci-town-shards.md` and the two tables. Don't open the PR, don't re-run or cancel any run.
