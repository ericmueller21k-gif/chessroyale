# Squads gets a reading of its own (Jan 1, 2027)

In Squads teammates see each other's picks, so there's no room to compare a pick with. The match scores then expect an honest player to find the best move about 41% of the time, whatever the position, and strong players beat that.

- **What:** each Squads match keeps 18 small counts of its picks: how clear the best move was, and whether they found it, before and from move 15. They outlive the picks. The full file reads them over all the player's Squads matches.
- **Logged only.** Reviews in Squads open on the match scores, as before.
- **Calls made here:** the moves from 15 on must say it by themselves, so prepared openings alone never read as an engine. Flat positions, where nearly any move is as good, are left out. It's on the case page and in the sum.
- **Measured** on 92 real people, about 19 matches each, before the deep check: the match scores send 14 honest people to review, and the reading puts 1 past 20 to 1. With an engine on half their picks, it's 42 and 48.
- **Not done:** knowing the player's rating, which would find 71 of those 92.
