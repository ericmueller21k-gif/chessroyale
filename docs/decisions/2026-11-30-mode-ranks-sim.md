# Mode ranks PR 2: measured (Nov 30, 2026)

The design's PR 2 ([docs/ideas/mode-ranks.md](../ideas/mode-ranks.md), section 5): `packages/sim/scripts/mode-ranks-sim.ts` →
[reports/mode-ranks.md](../../reports/mode-ranks.md), through PR 1's own functions.

**Changed:** 50 v 50's `fullField` 3 → 2. The smaller step keeps more of a match's luck out of the hidden rating (rank correlation with
true strength 0.63 → 0.71; with 10 real players 0.65 → 0.72); one other real player now moves half a match's RP (was a third).
Squads' `fullField` stays 2 (3 or 4: a little faster, no better ranking); 50 v 50's `placeWeight` stays 0.7 (0 to 0.7 measure the same).

**Not weights, for the director** (PR 1 / PR 4): 50 v 50's ratings compress (true 900-2100 settle within about 1450-1560 with
today's bot-like spread), so its tiers bunch and no setting spreads them yet; a seed on 1 v 1's scale drifts down for strong players
at the season's start; a true 1800 solo in Squads settles near 1655 (Risks 2, larger than the review's 1743).
