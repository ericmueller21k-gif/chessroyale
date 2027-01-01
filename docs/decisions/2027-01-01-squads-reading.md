# Squads gets a reading of its own (Jan 1, 2027)

In Squads teammates see each other's picks, so there's no room to compare a pick with. The match scores then expect an honest player to find the best move about 41% of the time, whatever the position, and strong players beat that.

- **What:** each Squads match keeps 18 small counts of its picks: how clear the best move was, and whether they found it, before and from move 15. They outlive the picks, which go after 3 days for most players. The full file reads them over all the player's Squads matches.
- **Logged only.** No level, case or result reads it. Reviews in Squads open on the match scores, as before.
- **Calls made here:** the moves from 15 on must say it by themselves, so prepared openings alone never read as an engine. Flat positions, where nearly any move is as good, are left out. It isn't on trial: it's on the case page and in the sum, averaged with the match scores.
- **Measured** on 92 real people, about 19 matches each. Honest people the match scores send to review: 14 on the judge's numbers. The reading puts 1 past 20 to 1. With an engine on half their picks: 42 sent to review, 48 past 20 to 1.
- **Not done:** the reading doesn't know the player's rating, which would find more (71 of 92).

The whole table: `notes/anticheat/squads.md` on `claude/director-notes`. The scripts: `packages/sim/scripts/anticheat-squads/`.
