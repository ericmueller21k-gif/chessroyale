# Flat positions don't count in a crowd match's score (Jan 1, 2027)

Where 8 moves or more are within 2 points of the best, nearly anything reads as the engine's move. With no room to compare with, the score
expects an honest person to find the best 41% of the time; real people did 30% of the time where one move was near it, and 77% in flat positions.

- **Changed:** 50 v 50, raids and Squads leave those picks out (`scoreSkip`, `FAIRPLAY.signals.flatMoves`; 0 turns it off). 1 v 1 doesn't.
- **Real people** (Lichess, March 2016; the engine is planted; no deep check), matches on watch, before and after. Squads, 96 people:
  honest 6.6% to 2.4%, the engine on half the picks 35% to 24%. 50 v 50 with a simulated room, 134 people: 5.4% to 1.7%, and 24% to 18%.
- **What it is not:** a better detector. At the same honest rate it finds about as many engine users as a higher watch bar would.
- **Simulated 50 v 50, 5 matches, pooled:** an engine on every move 98% to 95%; people who always play Maia's likeliest move 0.4% to 0.7%.
- **Tried and not taken:** correcting the expected chance by how many moves are near the best. No better on people it hadn't seen.
