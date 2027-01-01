# Engine users on many engines (J5, claude/anticheat-many-engines)

**Hand-off (Jan 1, 01:30Z; the big run isn't in yet)**
1. Today's 1 v 1 reading loses most of its evidence when the engine is an older one or set very weak. First look: 8 honest people, 513 counted moves.
2. Search depth hardly matters for a modern Stockfish: phone speed, 60,000 nodes and a deep search give the same evidence.
3. `refit+move late` gets part of the loss back, not all.
4. Running: GitHub run 53066926609 (8 runners, September 2026 players). Its output is sealed; the key is only in this session's box.
5. To read it: `data.ts open <dir>`, `data.ts labels`, then `read.ts` with `ENGINES=1`. The ideas helper has the frozen fit.
6. Which engine is which letter below goes to the director by message, not on this page.

## Setup
- **People:** real honest players from Lichess's September 2026 database, a month no other lane reads. Only the half of the names the frozen fit never saw. 12 games each in one clock.
- **Engine users:** each counted position of those games is put to seven engines or settings. A user then plays the engine's move in place of the person's, on a share of the moves. Every engine gets the same people, positions and shares, so a difference comes from the engine.
- **A move our judge didn't list** among its best 8 is scored by the judge as a real pick is. Without that, such a move was silently left out and the person's own move stayed.
- **Kinds (the director OK'd them):** every move and 40% for each engine; for the phone-speed one also 25%, 20%, only when worse, until comfortably ahead, and one of its 2nd to 5th choices.

## First look (8 people, 96 games, 513 counted moves)
Evidence a move is the natural log of how much likelier the move is from an engine user; the honest people themselves read -0.91 today.

| Engine followed | Called a mistake by our judge | Today | `refit+move late` |
|---|---|---|---|
| Our judge's own best | 0% | 0.94 | 1.08 |
| Modern Stockfish, full network (what other lanes plant) | 6% | 0.60 | 0.69 |
| Modern Stockfish, phone speed | 5% | 0.59 | 0.65 |
| A: older engine or very weak setting | 15% | 0.17 | 0.22 |
| B: the same | 16% | 0.14 | 0.16 |
| C: the same | 20% | 0.03 | 0.03 |
| D: the same | 19% | 0.02 | 0.04 |
| E: the same | 24% | -0.12 | -0.13 |

## Not measured
The deep check, the crowd's reading and the time-based readings on these engines; players past Maia's range; how often real cheaters use anything but a modern Stockfish.
