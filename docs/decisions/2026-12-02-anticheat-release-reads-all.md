# AntiCheat: 1 v 1's release reads every pool game since the pooling (Dec 2, 2026)

The #1139 delta review's D1. The release read only the last 30 days, and at 68% short sides ten solid games take about 31 pool games, so
a pooled player who plays less than about a ranked game a day never got out (the review's probe: 4 days apart, still pooled on day 40).
Now `poolAct` reads the newest `release.read` (60) pool games since the pooling however old, and the ten solid ones are read together
(`windowDays: Infinity` in the clean read, so an old engine game among them still keeps them in). The lock keeps 1 v 1's 30 days.
