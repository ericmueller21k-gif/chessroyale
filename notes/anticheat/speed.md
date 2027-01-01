# Speed, cost and capacity

> **Decided Jan 1, 04:47Z: the one-search speed-up does NOT go in; the five searches stay.** On 102 real people rated 2250 to 2720 (1,147 moves, 85 with a full match) the evidence a match rises 0.94 (95%: 0.25 to 1.63) with one search, and redrawn records at review or more go from 8 to 14 of 400 (none at the ban bar). Everything is on claude/anticheat-speed e17ed44f1, `reports/anticheat-speed-saved/`; that branch still holds the one-search code, so no PR from it. Next there, when wanted: two ways to share answers with five searches.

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

## One search isn't the same as five (Jan 1, 02:37Z, 853fa3d9a)
Simulated, all 12 banked games, each kind of player both ways, 5 matches each. At review or more, five searches then one:
- Honest players of 2400 to 2700: 211 then 262 of 12,000. Below 2400: 13 then 15 of 12,000. Refitting the honest model to one search isn't enough (211 to 252).
- Engine users, of 1,000 a kind: full engine 795 to 860; another engine's top move 977 to 980; hard positions only 240 to 318; in place of their own mistakes 176 to 206; the first three choices mixed 99 to 111; on 20 to 40% of moves 21 to 24 (1900) and 7 to 9 (1500).
- Real people so far: 25 people, evidence moved by -0.1 a match (-1.3 to +1.1), but only 7 of them rated 2200 or higher.

One search waits for a test on 103 real people of 2250 to 2720.

**Sharing answers between players isn't free either (corrected 02:38Z).** A position's five searches are split by the move the player chose, so two players with different moves are read by different searches. On 218 picks, another split changed "the best" on 18.3%, "in the first 3" on 7.3%, "near the best" on 12.8%. Two ways on: share only where the split is the same (no verdict changes, smaller saving, not measured), or one fixed split for each position (full saving; taken only if it flags no more honest players than today).
