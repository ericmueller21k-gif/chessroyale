# Back in a boss battle, and out of a party's floor (Dec 31, 2026)

From the Battle Tower sweep (whole games in the browser, 390 and 1366 px). Four small fixes:

- **Back in a boss battle, only the last move plays.** Loading the page again on your turn (a tower floor above 50) replayed every move of the
  game from the start before you could play. It now starts one move back, as the 50 v 50 already did. Moves that arrive while you're there
  still each play, a boss's double move too.
- **A party's floor you resigned has no place and one way back.** The page read "1st of 2", "Out in 1st place of 2.", and had Play again
  and Home, which both went to the tower. It now reads "You resigned", "You left floor 3", with Back to the tower, as every other tower
  end. It's "You resigned" and not the solo floor's "Defeat" because the party plays on and may still win.
- **Kick on a phone takes a tap in 44 x 44 px**, unseen, reaching down over the teammate it's for. It was 40 x 24 px. It looks
  the same; the God King, your pawn and other Kicks keep theirs.
- **Kicked from a floor that cost a life, you're told so** ("You were kicked and lost a life."), once your climb says the life went. Before
  your 2nd move it costs none, and the note is as it was.
