# Forfeiting a minion's fight costs a life (Dec 22, 2026)

Home's card says "Forfeiting counts as a loss", but a dungeon minion's fight forfeited there cost no life, and the maze started it again.
The director's call: past 10 moves it costs a life, as losing does. Under 10, where the card says it doesn't count, the fight still waits
and starts again. "Forfeit your game in progress?" follows the same rule.

- The life goes in the same step as the kept game, so closing the page can't save it. If the maze's code won't load, nothing is
  forfeited.
- With the maze on screen, you stay there and it says who won.
- The question used to open under the fight's black transition, a black screen with nothing to tap. It now comes first, over the maze;
  Cancel gives your move back. If the kept game is this very fight, the card shows instead: a Cancel there would lose the fight's place.
- A kept fight left so long that it goes stale still costs no life: nobody was told it would.
- The confirm's line, and "Leave the dungeon?"'s, no longer ends on one word alone ("loss.", "menu."): `text-wrap: pretty`. `balance` was
  tried too: it moved the lines of questions that were fine, and broke "5-minute" across two.
