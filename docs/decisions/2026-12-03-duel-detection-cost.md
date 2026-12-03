# The duel-detection test's cost, at its cause (Dec 3, 2026)

- **Asked** (the Dec 3 audit, N1): `fairplay-duel-detection.test.ts` ran 231-324 s. Does each settle re-score the whole window?
- **Measured:** no. The window and the level take about 5 ms a player. A device's post took 285 ms, nearly all in `legalMoves`:
  chess.js's public moves build SAN and two FENs per move, and the server asks 3-4 times per position.
- **The call:** `legalMoves` reads chess.js's internal generator, as Squads already did (its helper moved to rules.ts). A post now
  takes 30 ms and the file 30 s, not 226 s, so no shared test history is needed.
- **Same results:** `rules.test.ts` holds the moves to the public API; all 56 test databases (239 games) came out identical.
