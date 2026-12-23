# Online Santa can be beaten

Santa at the end of the Holiday Dungeon is meant to play like Maia at 1600. Online, the engine server plays him, and it has no Maia. He played Stockfish at 2333 there, and no simulated player beat him.

**What players see:** online, Santa makes human-sized mistakes, and strong players can win. His powers, his clock and his crate's rules are the same. More players will now earn the Claus Crate, still once per account.

**What a player wins** (`reports/santa-server-draw.md`; simulated players, games won)
| Player | Before | Now (played at 8 and 11; set to 9) | Santa on Maia, the target |
|---|---|---|---|
| 600 | 0 of 10 | 0 of 20 at 8 | 0 of 10 |
| 1200 | 0 of 20 | 4 of 25 at 8, 6 of 20 at 11 | 6 of 37 |
| 1600 | 0 of 20 | 4 of 35 at 8, 4 of 20 at 11 | 11 of 47 |

In plain words: a 600 player still doesn't beat him, and players at 1200 and 1600 should win roughly 1 game in 6. No games were played at 9 itself, and the samples are small. Maia's Santa lands between 8 and 11 by wins, and between 8 and 10 by the points he gives away a move.

**Why not a lower Stockfish level:** the blunder guard overrides it. At 1400, 1700 and 2000 the 1200 and 1600 players won 0 of 54.

**How:** `SANTA_MATCH.serverDraw` is his own number. The server draws his ordinary move from its scores by it (`looseDraw`), without the 10-point guard. He never gives a queen or rook away for nothing. The Abominable Snowman keeps his strength and the guard, and a test holds both.
**Also changes the easy stand-in, slightly:** they share the draw, which now never sets the best move aside as a gift.
**Still different from Maia's Santa:** more games reach 60 moves (17 of 35 at 8 for the 1600 player, against 2 of 47), which costs a life as a loss does.

- **Lane:** targeted. It changes how often a prize is won, so you may want the full lane. CI runs every spec, because `settings.ts` changes. Nothing on screen changes, so there's no key-sizes sheet. It sits on top of #1707.
- **Run here:** the full typecheck and the whole unit suite (11,116 passed, 6 skipped, 0 failed). No browser tests: the local ones have no engine server.

**Changed checks, old → new:** server `santa-match.test.ts`: "Santa's strength on the server is the stand-in for his Maia rating" → his moves go past the guard and the Snowman's don't. In that file's fake engine, his best move is now far ahead of the others, so each test's game stays the same. **New:** one test in `easy-stand-in.test.ts` (the best move is never set aside as a gift).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuHmJdwVRQ2Mk8r19W
