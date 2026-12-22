# Fair play: the crowd's one look has a share of the day's searches

Builds on #1629; merge that first. Players see no new text or screen.

- **A share for the look:** while a pooled player's one look waits, a third of the deep re-check's day (`deep.lookShare`) is kept for it.
  Off-peak its matches go first until that's spent. What's left when those hours end goes back to reviews and the closer watch. The daily
  budget is unchanged (`deep.dailySearches`, 500).
- **A position with no answer:** its match is passed over for the run. After three tries (`deep.failTries`) it waits behind every other
  match, and it never counts as read. A try counts only when the server answers another match in the same run, so an outage counts none.
- **Stored data:** one new column, `fairplay_matches.deep_fails` (empty: none).

The real queue, budget and schedule, four matches a day each, with players in review the whole time:

| Players in review | Look finished, before | After |
|---|---|---|
| 1 | day 31 | day 13 |
| 2 | not in 45 days | day 13 |

**The cost:** reviews have two thirds of the day while a look waits. For one player in review, the matches waiting when it opened were all read:

| Review | Before | After |
|---|---|---|
| 3 matches, no more played | day 1.1 | day 1.1 |
| 10 matches, no more played | day 3 | day 4 |
| 10 matches, four more a day (the newest are read first) | day 10 | day 30 |

**Tests:** 3 new in `fairplay-deep.test.ts` (two players in review never hold a look up; the share kept and given back; the unanswered
position and the outage), each failing without its part.
**Changed checks:** `account-data.test.ts`: the `fairplay_matches` columns, without → with `deep_fails`. `fairplay-deep.test.ts`, "the order":
with a fresh day → with the look's share of the day spent, as a look now goes before reviews until then.

**Lane:** full (fair play, stored data): the `full-e2e` label and a fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRurpQTWrSmh8GREkKn
