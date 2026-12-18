# Mode ranks PR 1b: each mode's spread, Squads' equal places (Nov 30, 2026)

PR 2's sim found 50 v 50's tiers bunched (76% Paragon), seeds off the mode's scale, and bot-filled squads settling low
([reports/mode-ranks.md](../../reports/mode-ranks.md), "PR 1b"). Eric's rules stand.

**Calls:**
1. **The spread goes in the expected score, not the ladder.** `MODE_RANKS.<mode>.spread`: the mode's expected score reads a
   rating gap that many times smaller (`modeExpected`), so the hidden rating settles on 1 v 1's scale; tiers, seeds and bot curve
   stay as they are. A ladder mapping would multiply each match's step by 9 (placements anywhere from Wood to Radiant).
2. **50 v 50: 9** (today's bot-like reading, Maia-calibrated; 2.5 if real players show 4 times the gap). After launch, set from
   settled 50 v 50 ratings against 1 v 1 ratings (settings.ts says how).
3. **Squads' equal place counts as the expected result** (`squadPairScore`), not ½. Four squads share 5th-8th without meeting, so
   ½ gave a squad that loses every round a floor of 0.21: weak squads floated up, and a solo's bots, at its rating, carried that
   3-4 times over. Among equals still ½. PR 1's call, not Eric's "entirely on your placement". Squads' spread is then 1.05.

**For Eric:** 50 v 50 is luck-heavy, so a 1200 is still expected to beat 39% of 1900s. Last among them now costs −16 (among
equals −20), not −1. That was already true once ratings settled; the seed no longer hides it.

Eric's OK, Nov 30, 2026: "All good to go".
