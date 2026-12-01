# 1 v 1 detection: calibrate on real games

**Theory status (Dec 1, #1127+theory branch):** a 72 KB masters/named-openings theory set landed on claude/duel-detection-theory; the sim's prep stress kind (8 engine moves past the book every game) still reads 580 per 1,000 at 2100, but real Lichess games leave theory early (22% still in theory past the book at 2100), so the stress kind likely overstates real prep. On real data: measure how often real strong honest players (incl. titled accounts) are reviewed; that settles it.

**Originally: FIRST, before anything else (found by #1127's sim): honest players who play engine-checked opening preparation are reviewed 753 per
1,000 at 2100 and 107 at 2600 (true on main too).** Fix it with real openings: e.g. a wide book from the Lichess opening explorer or the
masters database (positions played often by many rated players aren't counted), or repeats of the same position and move across a
player's games read as preparation. Prove it on real games.
 (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane) — QUEUED after the simplify job

Fable's point 10 (`git show origin/review/fable-duel-look:review.md`): the biggest gain left, for both speed and fairness, is to set the
bars on real people instead of a weakened engine. The Lichess open database (database.lichess.org, CC0) has rated games with clocks;
accounts closed for fair play are marked in Lichess's public account data. Run a few thousand games per rating band, from months after
Maia-3's training data, through the same judge, pricing and `duelLevel`; engine users from fair-play-closed accounts. Report the real
false-review and catch rates, real improvers, and test clock use and second-choice play on real data. Then re-set the bars and, if the
data supports it, replace the separate paths with one running sum per move (Fable 10). Also refit the server bars on real 2400+ games
(#1126 S2). Network: database.lichess.org and lichess.org's API must be reachable; if the proxy refuses them, stop and report the host
(the director asks Eric). Check Lichess's terms and the API's rate limits first; never more than they allow.
