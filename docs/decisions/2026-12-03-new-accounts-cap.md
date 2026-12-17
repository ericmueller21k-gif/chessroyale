# A daily cap on rank points from new accounts (Dec 3, 2026)

#1195's review, S5: one-game throwaways are a new pair each time, so the pair's cap never held and they still carried a Paragon V player to
Radiant IV. Now an established player gains at most `newAccounts.pointsPerDay` = **80** RP in 24 hours from all new accounts together.
Why 80: one division (`pointsPerDivision`). `farm-estimate.ts`, 400 wins over 2.8 days: 1-game throwaways Radiant IV (2519) → Paragon II
(1465), 4-game Sublime II (2310) → Paragon II, 10-game Illustrious II (1842) → Paragon II: +240 each, three windows of 80, however many
accounts. 40 gives Paragon IV (1345); 120 and 160 give Paragon I and Illustrious IV. An honest player's win over a new account is about
10 RP (half), so 80 binds after about eight such wins a day, which mostly happens in launch weeks; the hidden rating still counts those
wins and the ladder's adjustment (+10 a game at most) catches up later. **What's left of finding 3:** the farmer's hidden rating still
climbs (2269 after 400 throwaways); 50 even games against real 1500s bring it back to 1824 and the ladder to Gold II (1084), but only
once the farmer stops. A new account's 5 placement wins over fresh accounts still place it at Illustrious II (1900): placements have no points.

**A net, and finding 3 bounded rather than closed (the delta review, M2 and S1).** Counting only gains, an honest player who met many new
accounts lost rank while winning (60% wins over 30 a day: Paragon V to Gold II in a week). The cap is now on the net, losses to new accounts
counted; the farm's bound is the same (a farmer who wins every game nets what they gain, and a thrown loss costs what it frees). Finding 3
is **bounded at 80 RP a day**: a farmer who keeps going with 3 throwaways a day reaches Sublime II in 30 days and Radiant I in 60. Closing it
needs fair play's signal (most rated wins over new accounts that lost and stopped) or a season cap that would bind honest launch players.

