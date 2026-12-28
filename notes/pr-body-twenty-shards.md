**What changed.** Full browser test runs are split over 20 machines instead of 15, so the slowest should end at about 28 minutes instead of about 37. The same tests run. From the Dec 28 bloat sweep; the reason and the numbers are in `docs/decisions/2026-12-28-twenty-shards.md`.

**Players see:** nothing.

**Changed checks (old → new), all in `packages/server/test/ci-select.test.ts`:**
- The most machines a run uses: 15 → 20 (three expectations and two titles).
- No machine gets more than 3% over an even share → no machine gets more than 3% over an even share, or the longest single file where that is longer. Two language files are estimated at 1,300 s each, and an even share is now 1,082 s. A file can't be split.

**Lane:** CI config. The planner's unit tests pass (58). The `full-e2e` label is on, so this PR's own run uses the 20 machines.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
