# The room record (Jan 1, 2027)

Eric, Jan 1, on HunChess AntiCheat: "how to make it even stronger … to avoid low elo false reports."

- **What:** up to 50 people answer the same position at the same moment. What they picked, and their ratings, says how hard it was; a player's picks are measured against that over their newest 30 crowd matches.
- **It opens a watch, beside today's one-match rule, and does nothing more.** It can't open a review or the pool, hold a prize, ask for a deep check (1 v 1's included) or reach the automated reviewer, whose decision could turn it into a review. Today's rules still read exactly the newest 20 matches. Whether it may ever do more waits until real players on our own site have read clean.
- **Free:** the round's own numbers, no search; at a match's end about 5 ms a player at 12 picks a match, 18 ms at 60.
- **Kept:** with each pick, how many people chose each move, their ratings added up and what the move gave away (about 1.5 KB a player's match): no names, no ids, deleted with the moves (3 days, 30 when flagged). The lobby stores a position's answers once for everybody in it: a copy each would have taken a long match of 100 past the 2 MB one stored value may be. The summary keeps a few numbers a pick (about 350 bytes a match), as long as the match's row.
- **Calls made here:** the bars were set on simulated people and on public games of 2014, then checked on games of 2015; someone with no rating yet counts as 1500; Squads isn't read, since everybody there has their own board; a pick counts only with 9 others or more in the room, the fewest it was measured with; its line goes in the case's log once a day at most.
