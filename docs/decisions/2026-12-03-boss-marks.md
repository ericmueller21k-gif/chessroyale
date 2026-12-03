# Beaten-boss marks and the best tower floor (Dec 3, 2026)

The retention review's problem 7 (the director's brief, `hub`): a boss tile shows whether you've beaten him and on which difficulty, and the public profile shows the best Battle Tower floor.
- **What's stored:** every boss win is on its `results` row (`boss_id`, `team_won`), but no results row says the difficulty. Boss alone's difficulty is its Maia rating, which fair play's boss rows keep as `level` (`fairplay_bosses`, kind 'alone', since Nov 30). The call: the mark's color is the hardest Boss alone win found there; a boss beaten only in a raid, a party or the tower, or before Nov 30, is marked gold with no difficulty. No new column, so stored data is unchanged.
- **Solo wins count for your own marks** even though they're the device's word (the profile's "Boss tiers beaten" stays online only): only you see the marks, as with your XP and your solo tower floors.
- **The marks ride GET /api/tower** with the unlocks that the picker already asks for: one request and one store (`unlocks.ts`).
- **The floor goes in the header card's level row** ("Level 7 · Battle Tower floor 12"), the higher of solo and party. It isn't shown for a banned or boss-flagged player, as the tower's leaderboards leave them out.
