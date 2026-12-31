# Speed, cost and capacity

Newest first. "Alive" means built or still being worked on.

**Dec 31: games past Maia's range read first by the deep check. Alive, not built.**
Above about 2380 the devices' numbers tell an engine from a strong person worst, so those games gain most from a deep read. It needs a rule that strong players with prepared openings aren't flagged more than today. A rule was tested on new simulated players and held. It still needs the 1 v 1 helper's figures from real players, one shared rule, and a run with reads in short supply.

**Dec 31: a case or a report moves waiting games up. Alive, PR #1995.**
Before, a game could settle first and its player be reported or put at watch later. Such a game now moves up the queue at once.

**Dec 31: new games priced between a deep read's positions. Alive, PR #1995.**
A deep read takes about 2.5 minutes a side, and new games waited for all of it. The program now asks for new games every 10 seconds during a read. The read's numbers stay the same to the last digit.

**Dec 31: an engine that dies is noticed at once. Alive, PR #1995.**
Before, our program waited for good. Now a fresh engine is asked the same position again, and a player's side is marked as failed only if that one fails too.

**Dec 31: the deep check's queue is read from its ends. Alive, PR #1995.**
With 8,000 games waiting, one look at the list read about 40,000 database rows. It now reads 922. An idle look at the judge's list went from about 17,800 rows to 383.

**Dec 31: settling after 5 minutes instead of 30. Parked.**
It's already a setting (`duel.settleMinutes`). It stays at 30 until real players show how many devices answer late.

**Dec 31: a smaller deep search. A lead only (the ideas helper).**
On 48 sides, a quarter of the search told engines from people about as well, in 29 seconds a side instead of 112. It needs several hundred honest sides before anything is lowered.

**Dropped:** ideas 2 and 6 of the first report.

## Costs and capacity
- A deep read costs about $0.003 a side.
- One processor is full at about 3,000 players a day.
- If 1% of players are past the range, that's about 40 sides a day at 1,000 daily players (12 cents) and 400 at 10,000 ($1.20).
- These come from a timing model and simulated players, not live traffic.
