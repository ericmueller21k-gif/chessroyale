# Review: 1 v 1 fair play on real games (#1155). Read-only. Opus, xhigh. About 60 minutes

Full lane: fair play's bars and new checks. `claude/anticheat-real-games` (PR body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1155
--jq .body`; brief `notes/briefs/duel-detection-real-games.md`; decision `docs/decisions/2026-12-02-anticheat-real-games.md`; report
`reports/anticheat-real.md`). The director's call is to ship the real-player bars over the sim's (the sim's people are weakened Stockfish,
which plays the engine's 2nd/3rd choice by construction). Look hardest at: does the real-data evidence support these bars (sample sizes,
the 95% range, the fitted tail, selection of the 236/51/108; anything that could make real clean players read lower than ours will: our
judge's settings, counted moves, game lengths, time controls); the 2nd/3rd-choice model (`duelSecondChances`, `duelSecondRatio`): can an
honest strong player or a theory-heavy one reach 20? does it double-count with the level? is it gamed by a cheater mixing 1st and 2nd?;
timing and hard finds truly never flag (no path); the server's `inputOf` reading `control` and think times (missing/odd data, untimed games);
privacy of the pipeline and shard files (no names, ids, times or labels committed or uploaded; the cache never committed); the merge with
#1139 (the check in packages/anticheat). Revert-probe the main guards. Typecheck and the touched tests; any sim on Actions via batch.yml.
≤ one page `review.md` on orphan branch `review/anticheat-real-games` (must / should / nits, each with file:line and a failing case).
Commits end only with `Claude-Session: <your session URL>`. American English.
