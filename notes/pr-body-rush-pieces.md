Rush's twelve pieces: life follows the order a player expects, turned pieces come back, and the computer stops jamming its own files.

**Lane:** targeted (Rush only: rules, the computer, texts). Browser specs that cover it: `rush`, `rush-hands` and `rush-cards`.

**What a player sees**
- **Life:** passed pawn 48, hand 65, pawn 86, jester 92, knight 92, bishop 95, clock 98, fork 110, broker 126, king 136, rook 240, queen 265.
- **New costs:** knight 4, bishop 1.5, rook 7.5, queen 10, king 6, clock 1.5, fork 3.5, broker 3.5. Points are unchanged.
- **Every turned piece** turns forward again after 4.25 seconds (a queen after 2), once only. A queen keeps her wind meanwhile.
- **The computer** answers a crowd at once and leaves a jammed file.
- **Pieces page:** new lines for the rook, the queen and the passed pawn, the line about turning shows, and the matchups are regenerated.

**Champions** are still off. With them off, 160 battles match the balanced version (b88d59dd1) step by step. With them on, every champion test passes with no expected number changed. The merge brought out a battle that never ended: a computer hunting a champion filled its queue of five behind its own stuck pieces. It now skips a jammed file; the 231 pairs in `rush-pairs` all end, and so do 693 other battles.

**Balance** (`reports/rush-balance.md`)
- Met: defending wins 55 to 58%, 3.6 to 3.8 stopped pieces on the board, a beginner wins 63% on easy, a good player 59% on hard.
- Missed and accepted: the pawn and passed pawn as main pieces (32 and 33%, goal 35), a beginner on normal (33%, goal 35), one fair answer to a bishop, and stretches over 45 seconds without a point (normal 12%, hard 16%).

**Checks changed, old → new** (`packages/chess/test/rush.test.ts` unless named)
1. A rook holds a queen → the queen beats a rook 9 to 0 (two checks).
2. A jester is better than pawns → removed, no longer true.
3. A rook against a fork: the fork scores 0 → the rook wins 5 to 0.
4. A pawn turned home gives its points away: turned after 40 steps → after 20.
5. New: the life order, no queen stopped by pawns or jesters for less than half her cost, and a turned piece comes back once.
6. `packages/app/test/rush-feel.test.ts`: the turned queen is set up with `back`, where it was `next`. Same checks.

**Tested by the author:** typechecks, all of the app's, server's and core's tests, Rush's and the sims', and the three browser specs on the built app. The Pieces page and two battles were looked at in 360 x 640, 390 x 844 and 1366 x 768.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
