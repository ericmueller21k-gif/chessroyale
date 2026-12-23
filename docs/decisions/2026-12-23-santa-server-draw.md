# Online Santa plays at the strength he was given (Dec 23, 2026)

Santa was set to play like Maia at 1600. The engine server has no Maia, so online he played Stockfish at 2333. In simulated games, nobody
rated 600, 1200 or 1600 beat him (0 of 50).

- **A lower Stockfish level doesn't help.** The blunder guard overrides it: 1400 played almost the same moves as 2333.
- **His own draw instead** (`SANTA_MATCH.serverDraw`, 9): he picks more loosely from the server's scores, without the guard. He never gives a
  queen or rook away for nothing.
- **Why 9:** it sits between two settings played, on either side of how often players beat Maia's Santa.
- **The Abominable Snowman is unchanged** (Eric's rule).

His prize crate is now winnable online, once per account as before.

Numbers: [santa-server-draw.md](../../reports/santa-server-draw.md).
