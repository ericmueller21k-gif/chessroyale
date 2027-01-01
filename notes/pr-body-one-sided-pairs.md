# Fair play: one-sided 1 v 1 pairs on the review page

The review page has a new `pairs` tab. It lists two accounts that played 15 or more rated 1 v 1 games against each other in the last 30 days, where one won at least 70% of the points and scored 3 standard deviations or more above what their ratings said before each game.

**It only shows.** It opens no case, moves no level and stores nothing. The list is worked out from the stored games when the tab opens. Weekly Cup games, unrated games, test accounts and house players are left out.

**The numbers** (`reports/one-sided-pairs.md`; the players are simulated)
- Honest pairs: listed 0.00% to 0.10% of the time for friends, coaches with pupils, and players improving or on a losing streak. The highest is 0.87%, for a player rated 300 too low.
- Every game given away: listed 63% to 100% of the time, depending on how much the two play.
- It misses pairs that give away only some games: 0% to 84% are listed.

**What players see:** nothing. What admins see: the new tab.

**Tests**
- New: `packages/anticheat/test/pairs.test.ts` (the math and the bar) and `packages/server/test/fairplay-pairs.test.ts` (the read and the tab).
- Changed or removed checks: none.

Lane: full (fair play). Settings: `FAIRPLAY.duel.pairs`. Decision: `docs/decisions/2026-12-31-one-sided-pairs.md`. Area page: `docs/areas/fairplay.md`.
