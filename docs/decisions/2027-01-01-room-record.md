# The room record (Jan 1, 2027)

Eric, Jan 1, on HunChess AntiCheat: "how to make it even stronger … to avoid low elo false reports."

- **What:** up to 50 people answer the same position at the same moment. What they picked, and their ratings, says how hard it was. A player's picks are measured against that over their newest 30 crowd matches.
- **It opens a watch, beside today's one-match rule, and does nothing more.** It can't open a review or the pool, hold a prize, ask for a deep check (1 v 1's included) or reach the automated reviewer. Today's rules still read exactly the newest 20 matches. It may do more only once real players on our own site have read clean.
- **Free:** the round's own numbers, no search, a few milliseconds a player at a match's end.
- **Kept:** how many people chose each move, their ratings added up and what the move gave away. No names, no ids, deleted with the moves. The lobby stores a position's answers once for everybody in it, since a copy each would pass the 2 MB one stored value may be. The match's summary keeps a few numbers a pick.
- **Calls made here:** the bars were set on simulated people and public games of 2014, then checked on games of 2015. Someone with no rating yet counts as 1500. Squads isn't read, since everybody there has their own board. A pick counts only with 9 others or more in the room, the fewest it was measured with. Its line goes in the case's log once a day at most.
