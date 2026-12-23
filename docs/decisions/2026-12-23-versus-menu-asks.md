# The side menu asks before leaving a 1 v 1 on the versus screen (Dec 23, 2026)

On Oct 16 a computer's side menu was left to leave the game during the versus moment, with no question
([decision](2026-10-16-1v1-browse-while-queued.md)). That line was the builder's own call, made before leaving early cost anything. Eric's "no
confirmation needed" was about leaving while still searching, and that stays. Leaving this way also never told the server: the opponent went on
through the vote and into play against nobody.

- **Now:** once a game is found, the menu is the board's own (`duelNav`). Every entry, the logo and "Chess first" too, asks "Leave the match?" with
  what it costs, then opens the page picked. The opponent is told at once.
- **Left open,** the question goes on into the vote and play, with that moment's words.
- **The browser's Back** is as on every game screen: with a page of ours behind it, nothing moves. With none (HunChess opened straight to the game), the
  browser leaves the site, and no question of ours can show.
- **Found by** a test that failed once in CI (#1697): the game's state says "vote" a moment before the page draws it, and a fast click landed there.
