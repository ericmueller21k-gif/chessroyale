# One rule for the move played when your time runs out (Dec 2, 2026)

Eric, Dec 2, on Dash: "it feels like he plays ... really strong moves for you ... it should be the same for everything ... a move
that ... doesn't lose you the game, but it shouldn't be like a top engine move ... it's better to just do nothing".

The call: one picker, `timeoutMove` (`TIMEOUT_MOVE`: skip the judge's top 3; a safe move below them within 10 points at random,
else the least-bad safe one below them that keeps the game about level, else the weakest top move that does), for Dash's flag, 50 v 50's misses, every turn nobody
picked, and Squads. Safe means the exchange check finds nothing left to be taken and no mate in one. It lives in the chess package
because core has no chess rules. Passing up a piece the other side hung is allowed, so not moving costs something; skipping a
needed recapture isn't (the brief's plain "least-bad" did, spoiling 5% of games in the sim). Each site keeps its own seeded draw.
Numbers: reports/timeout-move.md.
