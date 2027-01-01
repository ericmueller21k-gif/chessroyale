# A whole season: every rule at once, over 90 days

Branch `claude/anticheat-season`, scripts `packages/sim/scripts/fairplay-season-sim.ts` and `fairplay-season-report.ts`. Newest first. Everything here is simulated. No live rule is changed.

## Jan 1: the crowd's deep check can't keep up, and two free fixes mend most of it

50 v 50 only, 1,000 players over 90 days, about 1.3 matches a player a day, every engine user cheating there, nobody deciding reviews. One seed so far, two more running: 12 every-move users a cell at 3%, 40 at 10%, so read the catch columns as directions.

**Searches a day per 1,000 players with no limit** (last 30 days, 3% engine users, human-like honest players). Today's limit is 500.

| | 100 real people in a room | 20 in a room |
|---|---|---|
| Today | 43,000 | 45,000 |
| A position read once a match, its answer kept for everyone in it | 2,800 | 8,700 |
| That, and one search a position in place of one for every 8 legal moves | 560 | 1,700 |
| Both, the fairer review (`reviews.md`), and on watch only matches scoring 2 or more | 270 | 490 |

- The share of engine users hardly matters (today's rules, full rooms: 41,600 at 1%, 45,000 at 10%). Nearly all the reading is on honest people on watch or in review.
- Stockfish-like honest players cost up to about 15% more. More matches a day cost more in every row.
- **At 500 a day** the middle every-move user is pooled after 7 to 51 matches today, and after 2 to 3 with no limit. With both fixes: 2 to 5. With the fairer review as well: 2 to 3.
- A bigger limit alone is a poor fix: 2,000 a day still takes 5 matches, 8,000 takes 3.
- The cheaper watch halves today's reading, but saves almost nothing by itself once answers are kept for the match.
- Reading each unpooled player's two highest-scoring matches first looks better than today's order (10 of 12 pooled within 10 matches, against 7 of 12). Too few to call.
- With a person deciding 10 cases a day, always rightly, 500 is enough for a middle of 3 matches: the person hides the problem.
- **Not checked here:** whether one search is as good as five. That needs real positions (the cost helper).

## How far to trust the sim

- **The same as the server's own code for 598 of 600 players.** Four small seasons (150 players, 16 to 20 days, 20% engine users) were replayed through the real functions (`packages/server/scripts/season-parity.ts`), comparing each player's status at every step. The last 2 aren't traced.
- The replay found two mistakes: a 1 v 1 game with no move past the book took a place in the 10-game window (the pool sim had it too, now fixed), and the crowd's reading was done once a slot where the server reads in small runs.
- **Honest people are played two ways, and neither is a real person.** "Stockfish-like" reads more like an engine than people do, so it's the high end. "Human-like" picks as Maia does, which is the model the 1 v 1 check compares with, so it flatters that check. Honest rates come from real people's games, never from here.
- **Assumptions:** six in ten players are there on day 0 and the rest join over the season. About 2 ranked 1 v 1 games and 1.3 crowd matches a day. In full seasons half of the engine users cheat in both modes and a quarter in each alone. Once pooled, a third use the engine more, a third the same, and a third stop.
  A person decides 10 cases a day, always rightly, from the next day on. No reports, and nobody banned comes back on a new account. Preparation is modeled in 1 v 1 only, as known theory the check leaves out.

## Next

Full seasons with both modes (2,000 players, 90 days, 1, 3 and 10% engine users): today's rules, each new way out of the pool, the fairer review, everything together with and without a person. They had to restart after the reading fix and go to GitHub's machines after 02:00 UTC.
