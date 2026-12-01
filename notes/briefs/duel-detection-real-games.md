# 1 v 1 detection: calibrate on real games (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane) — QUEUED after the simplify job

Fable's point 10 (`git show origin/review/fable-duel-look:review.md`): the biggest gain left, for both speed and fairness, is to set the
bars on real people instead of a weakened engine. The Lichess open database (database.lichess.org, CC0) has rated games with clocks;
accounts closed for fair play are marked in Lichess's public account data. Run a few thousand games per rating band, from months after
Maia-3's training data, through the same judge, pricing and `duelLevel`; engine users from fair-play-closed accounts. Report the real
false-review and catch rates, real improvers, and test clock use and second-choice play on real data. Then re-set the bars and, if the
data supports it, replace the separate paths with one running sum per move (Fable 10). Also refit the server bars on real 2400+ games
(#1126 S2). Network: database.lichess.org and lichess.org's API must be reachable; if the proxy refuses them, stop and report the host
(the director asks Eric). Check Lichess's terms and the API's rate limits first; never more than they allow.
