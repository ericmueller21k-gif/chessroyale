# The 1 v 1 end page: RP and XP in one spot, the two bars together (Dec 13, 2026)

Eric, Dec 13: RP and XP "share one spot", and he picked mockup B for the bars ("no box: the rank emblem big on the left, the rank bar and
the level bar beside it"; notes/mockups/end-screen-bars.html on the director's branch). The rank bar fills "in the rank's own color".

- **One spot** (`EndRewards` `plate`, `.es-spot`): both numbers drawn in one grid cell, so it's the taller one's size from the first frame;
  the sequence shows RP's first, then XP's (or its "No XP: …" line) in its place. Placements and top tiers have no RP number: XP from the start.
- **Only the 1 v 1's end page** (ranked and Weekly Cup) takes the plate. Every other end screen keeps its one XP box: the item was the
  ranked page, and changing the boss, tower, crowd and Squads pages too is Eric's call. Flagged to the director.
- **The emblem is 48 px** (its sheet's own size, so it stays sharp), beside two 36 px rows; the mockup's 56 px would blur it.
- **Each rank's color is its tier's** (`RANKED_1V1.tiers[].color`, already each emblem's main color), solid, with a thin inner edge so Silver
  reads on the light bar. It changes as the fill crosses into a new tier.
- The bar's readout is "43 / 80 RP" (the mockup's); placements still say "1 of 5 placement games".
