# Squads fair play's e2e waits for a pick the game counts (Dec 2, 2026)

#1129's e2e failed on CI (desktop, both tries). The game was right: the retry's three picks were at plies 1, 4 and 6 (the bots'
Start vote chose the normal start, so all were in the book), and the last had one legal move (forced, so no gap). Try 1 had no
pick counted either. Bo, Ann's teammate on the same engine and think time, could also pick her move first (a teammate's skip).
The calls: Ann plays until a played half has a pick the game counts (core's `skipReason` on her pick as her device saw it, any
capture taken as a possible recapture); Bo picks after her; a forced move's expected gap is none. The checks stay. No code change.
