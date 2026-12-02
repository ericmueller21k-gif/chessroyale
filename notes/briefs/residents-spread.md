# Residents' rating spread: reach pooled players' ratings (AntiCheat delta 2's open item). Opus, high (matchmaking, fair play). About 1 h

Branch `claude/residents-spread` from main. Read CLAUDE.md, `docs/areas/fairplay.md` (Open items: "residents sit at 600 to 2,200, so a
pooled player far above waits while the range widens"), `docs/areas/matchmaking.md`, `packages/server/src/resident.ts` and the residents'
settings. The problem: residents (house players that keep ranked 1 v 1 alive and take pooled tickets) sit at 600-2,200 (mean 1,150); a
pooled engine user is usually rated high, so they wait for the range to widen (10 points a second) while an honest player at that rating
meets people at once: a tell, and a long wait. Do:
1. Measure: from the code and settings, how long a pooled ticket at 2,000, 2,300, 2,600 waits for a resident today vs an honest one.
2. Give residents a spread that reaches pooled ratings (e.g. up to the top of Maia's range and past it with Stockfish), weighted so a
   pooled player at any rating meets one about as fast as an honest player at that rating meets anyone. Every number in settings.ts.
   Check the residents' host's engine cost at higher strength (docs/areas/ops.md): say the cost in the PR body; don't exceed today's
   host unless the cost is small, and say so.
3. Tests: a unit test that a pooled ticket at 2,600 meets a resident within the honest wait; one at 1,200 unchanged.
4. Update `docs/areas/fairplay.md` (close the open item) and matchmaking.md; decision note (five lines).
Typecheck + the touched tests; no sims unless needed (then batch.yml on Actions). Push at each real step; `notes/pr-body.md` (lane:
targeted; checks changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
