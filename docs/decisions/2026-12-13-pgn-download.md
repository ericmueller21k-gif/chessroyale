# Download a game's moves as PGN (Dec 13, 2026)

Eric, Dec 13: "Is there a way for players to export the game log ... download the move list ... however normal chess sites read chess."

- **Where:** "Download PGN" under Home on the 1 v 1 end page (every size), built on the device from the game's moves; and a "PGN" pill on
  each 1 v 1 game in your own profile's Recent Matches, from the server (`GET /api/1v1/games/<id>.pgn`).
- **Who:** the server answers only the game's two players, and "not kept" for anything else, so nobody learns of a game that isn't
  theirs. Other people's profiles show no PGN pills.
- **How long:** while the game's moves are kept (`RANKED_1V1.gamesKeepDays`, 30 days); after that the pill shows greyed with why.
- **The text** (`@chessroyale/chess/duel` `gamePgn`): the seven standard tags, TimeControl ("180+2") and Termination, the moves in SAN
  wrapped at 80 characters, the result; an aborted game is "*". Quotes in a name become apostrophes (chess.js rejects escaped quotes).
