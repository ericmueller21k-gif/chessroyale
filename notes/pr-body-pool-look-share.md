# Fair play: the crowd's one look has a share of the day's searches

Follows #1629. Players see nothing new.

- **A share for the look:** while a pooled player's one look waits, a third of the deep re-check's day (`deep.lookShare`) is kept for it.
  Off-peak its matches go first until that's spent. What's left when those hours end goes back to reviews and the closer watch. The daily
  budget is unchanged (`deep.dailySearches`, 500).
- **A position with no answer:** the run asks a known position (two kings), then the first one again. The known one silent too: the server is
  down or still starting, so the run ends and no match is charged. Otherwise the match has had a try and is passed over for the run; after
  three (`deep.failTries`) it waits behind every other, never counted as read, with one line on the ops page.
- **At most 8 players a run** (`deep.perRunPlayers`): one touching 40 made 1,001 D1 queries (a run may make 1,000), now 195; 323 at its worst.
- **Players pooled together:** the oldest match first, whoever's. A look with such a position gives up its place, so it holds up nobody else's.
- **After a release:** a match played between the look's last and the release counts only once it's deep-checked (`weighed`).
- **Stored data:** one new column, `fairplay_matches.deep_fails` (empty: none).

The numbers below assume four matches a day each and about 100 searches a match (20 moves, five searches each). With one player in review the whole
time, the look is finished on day 13 (day 31 before); with two, day 14 (not in 45 days before). Pooled the same day, nobody in review, the last
player is freed on day: 1 player: 6. 2: 10. 3: 15. 5: 23. 10: 45. 20: 89. (One player's look at a time: 6, 15, 27 and 51 for 1, 2, 3 and 5.)
At 80 searches a match (the review's run): 20 players: 71. 40: about 140. With an unanswered position in one of two looks, the other is freed on
day 6.

**The cost:** reviews have two thirds of the day while a look waits. For one in review, all read on day 1.1 → 1.1 (3 matches), 3 → 4 (10
matches), 10 → 30 (10 matches and four more a day, the newest first).

**Tests:** 7 new in `fairplay-deep.test.ts`: two players in review never hold a look up; the share kept and given back; players pooled together;
the unanswered position and the outage; three or four such matches at the front; an engine asleep at each run's start; 8 players a run.
The tests' database now throws on a value D1 wouldn't keep (Infinity, NaN, a bigint): all 168 server test files pass with it.
**Changed checks:** `account-data.test.ts`: the `fairplay_matches` columns, without → with `deep_fails`. `fairplay-deep.test.ts`: "the order", a
fresh day → the look's share spent; "never freed on fewer than 20", the match after the look read alone → a newer unread one too; "a position's
whole budget", searches used after a silent answer 2 → 3 (the known position's counts too).

**Lane:** full (fair play, stored data): the `full-e2e` label and a fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRurpQTWrSmh8GREkKn
