# Ranked 1 v 1 detection v2: the human-move check (Dec 1, 2026)

Eric (Dec 1): "flagged in about 25 moves, not 10 games"; "what if somebody ... slowly cheats up to 2,000?". Numbers:
`reports/fairplay-duel.md`; how: [fairplay.md](../areas/fairplay.md).

- **The honest number is the held-out one:** Maia reads people drawn from Maia as 0 by construction. Held-out people
  (Stockfish's limited strength) at a steady level: **10.7 per 1,000** reviewed within 30 games. Per 1,000 over
  100 games: improving 1300 to 1800 in 50 games, 225; 1500 to 1800 in 100, 85. Returning 400 above their rating, 133; at 2400, 8.
- **Bars:** fast path 11 for one game, 15 for two, set to that rate. Engine on every move, after game 1: 61% at 1200 to 25% at 2100,
  new accounts 18%; 99% within 5. At 40% of moves, 51% within 30 games; 30%, almost never; critical moments only, 84% within 5. At 5
  per 1,000 (12/16, games 20/22): after game 1, 53% to 15%.
- **Each move against a person at their level:** Maia-3's chances blended 30% with v1's, as a mixture, priced on our residents' host.
  Untested: Stockfish on real phones (N-b: read the crowd lobby's phone disagreement logs before leaning on `disputeWatch`).
- **The anchor:** the rating 50 games ago plus 150; after a person's decision, never below their rating's top then.
- **The look-back and the climb raise a watch only:** honest improvers crossed the look-back more often than climbers did.
- **Past Maia's range** (rating plus 2 deviations past 2500): a watch only. Maia has no people there to set a raised bar on. The cost:
  engine users settled past about 2380 are watched, never reviewed by detection; a report still opens a review.
- **Clock:** no data separates it; shown on the case page.
