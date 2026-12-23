# The side menu asks before leaving a 1 v 1 on the versus screen (Dec 23, 2026)

On Oct 16 a computer's side menu was left to leave the game during the versus moment, with no question
([decision](2026-10-16-1v1-browse-while-queued.md)). Leaving a ranked game early has cost something since, and every other way out asks. This one
also never told the server: the opponent went on through the vote and into play against nobody.

- **Now:** once a game is found, the menu is the board's own (`duelNav`): "Leave the match?" and what it costs, then the page picked. The opponent is
  told at once.
- **Found by** a test that failed once in CI (#1697): the game's state says "vote" a moment before the page draws it, and a fast click landed there.
