# Fair play: the crowd's one look has a share of the day's searches

Builds on #1629; merge that first. Players see no new text or screen.

- **A share for the look:** while a pooled player's one look waits, a third of the deep re-check's day (`deep.lookShare`) is kept for it.
  Off-peak its matches go first until that's spent. What's left when those hours end goes back to reviews and the closer watch. The daily
  budget is unchanged (`deep.dailySearches`, 500).
- **A position with no answer:** its match is passed over for the run. After three tries (`deep.failTries`) it waits behind every other
  match, and it never counts as read. A try counts only when the server answers another match in the same run, so an outage counts none.
- **Players pooled together:** the oldest match first, whoever's. A look with such a position gives up its place, so it holds up nobody else's.
- **After a release:** a match played between the look's last and the release counts only once it's deep-checked (`weighed`).
- **Stored data:** one new column, `fairplay_matches.deep_fails` (empty: none).

The real queue, budget and schedule, four matches a day each, with players in review the whole time:

| Players in review | Look finished, before | After |
|---|---|---|
| 1 | day 31 | day 13 |
| 2 | not in 45 days | day 13 |

Pooled the same day, nobody in review, the last player freed on day: 1 player: 6. 2: 10. 3: 15. 5: 23. 10: 45. 20: 89. (One player's look at a
time: 6, 15, 27 and 51 for 1, 2, 3 and 5.) With an unanswered position in one of two players' looks, the other is freed on day 6.

**The cost:** reviews have two thirds of the day while a look waits. For one in review, all read on day 1.1 → 1.1 (3 matches), 3 → 4 (10
matches), 10 → 30 (10 matches and four more a day, the newest first).

**Tests:** 4 new in `fairplay-deep.test.ts` (two players in review never hold a look up; the share kept and given back; the unanswered
position and the outage; players pooled together), each failing without its part.
**Changed checks:** `account-data.test.ts`: the `fairplay_matches` columns, without → with `deep_fails`. `fairplay-deep.test.ts`: "the order", a
fresh day → the look's share spent; "never freed on fewer than 20", the match after the look read alone → a newer unread one too.

**Lane:** full (fair play, stored data): the `full-e2e` label and a fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRurpQTWrSmh8GREkKn
