# Chandy's first-capture test: a picker that gives him a piece

Dec 13, 2026. The flake: `e2e/chandy.spec.ts` "his first capture" failed once on main (run 49133854485, phone) with no power event at all.

- **Cause: the test's picker, not his brain or the switch.** It played a move only when it left a piece undefended and attacked; otherwise
  it fell back to the moves in name order (a3, Ra2, Ra1, Ra2, ...), which never bring a piece near his. So whether he could ever capture
  depended on his own opening. In the failed run he played ...e6, ...c5, ...b6, ...Be7, ...Nc6, ...Bf6 and ...d5 only at move 7, and the
  8-move loop ran out. In the passing retry he played ...d5 at move 2, c4 hung, and he took it. The switch (`?power=lockon`, testCapture)
  took the first piece offered both times.
- **Fix:** each move gives him what his switch would take (testCapture after the move, never the queen). Until a move can, the test plays a
  plain opening (e4, d4, Nc3, Nf3, Bc4, Bf4). Offline, over 2,000 games each against random and "safe random" openings: the old picker
  gave him no capture in 8 moves in about 1.5% of games (and only on the 8th in about 1% more, which also fails); the new one gave him a
  capture by your 2nd move in every game. Locally: 5 of 5 on phone. The loop's 8 moves stay as they were.
