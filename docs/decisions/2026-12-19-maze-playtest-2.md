# The token maze, Eric's playtest, part 2 (Dec 19, 2026)

Eric, Dec 19: "Need to be able to tap mini map to see where you've already been ... if you have pawn selected keep it selected after you
tap ... pawns can move 2 spaces if it's in a direction you didn't just move in." Then: "You are randomly given only one special piece to
choose from, pawns remain highlited", and "if you grab it, it adds a knight and makes your next move automatically highlight knight".

Calls made here (how it works: docs/areas/dungeon-tokens.md):
- The king is in the roll and stays free. Stuck, you get a free reroll, then the king after `rerollsMax`.
- A won fight's move rolls and sets your last way; a lost one changes neither.
- A piece is picked up at any step of a move; a present still needs the move to end on it.
- Only the pawn stays picked; the trail marks every tile walked.
- Test switches `?seed=<n>` and `?allpieces`.
