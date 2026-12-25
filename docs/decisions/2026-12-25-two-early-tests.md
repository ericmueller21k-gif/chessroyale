# Two tests that looked too early or won too soon (Dec 25)

Both passed on their retry in the sign-up's full run (#1762). Neither is a fault in the game.

- **Folio's Draft** (`e2e/folio.spec.ts`): the test's player takes the engine's best move, and it mated Folio in 10 moves, before a
  piece was folded. Its moves now have to leave the battle going (`goesOn`), in the Crease test too. The quiet fallback left out checks
  ("+") but not mates ("#"): both now.
- **The party's card with its connection down** (`e2e/squads-play.spec.ts`): the tap on "Create a party" waits for the card to hold still,
  but goes in mid-slide when the slide's first frames are late. Both measures were then taken mid-slide (it rests at 127 px; CI read
  130.5, then 129.1). The first now waits for the card to be still (`settled`). The card is drawn once, never twice.
