# Ranked 1 v 1 detection v2: the human-move check (Dec 1, 2026)

Eric (Dec 1): "flagged in about 25 moves, not 10 games"; "what if somebody ... slowly cheats up to 2,000?". Numbers:
`reports/fairplay-duel.md`; how: [fairplay.md](../areas/fairplay.md).

- **The honest number is the held-out one:** Maia reads people drawn from Maia as 0 by construction. Held-out people
  (Stockfish's limited strength) at a steady level: **9.0 per 1,000** reviewed within 30 games. Per 1,000 over 100 games:
  improving 1300 to 1800 in 50 games, 35; 1500 to 1800 in 100, 77. Returning 400 above their rating, 83; at 2400, 5; at 2700, 0;
  new accounts seeded 2000 to 2400 from other modes, 7 to 13.
- **Bars:** fast path 11 for one game, 15 for two, set on the steady rate (10.7 before the call below). Engine on every move, after
  game 1: 63% at 1200 to 19% at 2100, new accounts 18%; within 5, 100% (new 97%). At 40% of moves, 25% within 30 games; 30%, almost
  never; critical moments only, 85% within 5. At 5 per 1,000 (12/16, games 20/22): after game 1, 56% to 15%.
- **Each move against a person at their level:** Maia-3's chances blended 30% with v1's, as a mixture, priced on our residents' host.
  Untested: Stockfish on real phones (N-b: read the crowd lobby's phone disagreement logs before leaning on `disputeWatch`).
- **The anchor:** the rating 50 games ago plus 150; after a person's decision, never below their rating's top then, nor above their
  rating's top now (N4).
- **Honest improvers and returning players (the director's call, Dec 1, between the delta review's two options):** a game anchored
  below the top of their rating counts toward a watch only, and accuracy and results points raise a watch only: a review rests on the
  move evidence alone. Chosen over raising the games' bars (24/22: improvers 125 in the review's probe) because it protects honest
  players more for the same every-move catch. Here: improvers 225 to 35 (1500 to 1800: 85 to 77), returning 133 to 83, steady 10.7 to
  9.0, every move unchanged. The cost: part-time use reads less (40% of moves within 30 games, 51% to 25%), and a slow climber is
  watched (84%) but almost never reviewed by detection (11% to 1%).
- **The look-back and the climb raise a watch only:** honest improvers crossed the look-back more often than climbers did.
- **Past Maia's range** (rating plus 2 settled deviations past 2500): one game's bars only, a review from 16 and a watch from 11, never
  the games' bars. In the delta review's probe no honest 2400 or 2700 game reached 16 (the highest 12.8 over 400 careers), while a fifth
  of every-move engine users at 2400 did within 30 games (13% here), and the games' bars kept 440 and 913 per 1,000 honest players there
  at watch (now 85 and 47). The cost: engine users settled at 2400 are at watch within 5 games 37% of the time (100% before). A new
  account seeded high from other modes is read with a settled deviation for this (N1): with the engine on every move, seeded at 1900 it
  is reviewed within 5 games 87% of the time, at 2100 52% (its rating passes 2380 by game 2). A report still opens a review.
- **Clock:** no data separates it; shown on the case page.
