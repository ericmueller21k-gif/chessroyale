# Pawn Pair costs 25 (Dec 13, 2026)

**Eric (Dec 11):** "This pawn pair should probably cost about 25, not 14."
**The call:** `TOWER_SHOP.items["pawn-pair"].price` 14 → 25. It sells back for 12 (`sellPrice`: half, rounded down). It now sorts after
the Reinforcement Bishop and the Comeback Knight (22) in the card's cheapest-first order. No test or Handbook line pinned 14.
