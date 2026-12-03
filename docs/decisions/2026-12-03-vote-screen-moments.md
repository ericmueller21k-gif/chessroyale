# The vote screen draws at its own moments, not every frame (Dec 3, 2026)

Eric, Dec 3 (the performance hunt): find what costs a phone without costing quality. The pre-game vote (50 v 50, Squads) rendered its
whole screen, a hundred pawns, every frame (`useFrameNow`). Now it renders at each moment its look can change (`voteMoments`: a vote
showing, its pawn landing, the close, the banner's cues, the "in N…" seconds, the zone tags), through `useNowAt` (Countdown.tsx), which
watches frames from just before each moment, so each still lands in the first frame after it. Measured: a bot's pawn turns "in" after
its vote's moment p50 9 ms, p90 16, p99 18 on main and the same on this. The pawns' 700 ms glides (`left`/`top`) still lay the page out
while they run: a separate, bigger change (notes/perf-battle.md, cause 3b).
