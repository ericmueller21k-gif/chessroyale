# AntiCheat: real games at 10-20x the scale, on all 40 runners. Opus, xhigh (fair play data). About 3 h (mostly runner time)

Eric, Dec 2: keep investing in AntiCheat, and use the 40 GitHub runners. The bars rest on 236 random clean players (95% range 0-16 per
1,000; a fitted tail 0.3-0.4), 51+103 improvers, 108 new accounts, ~175 within Maia's range; bullet (1+1, offered) was never read; Maia's
levels were read at Lichess ratings. Read `reports/anticheat-real.md`, `docs/decisions/2026-12-02-anticheat-real-games*.md`, the pipeline
`packages/sim/scripts/anticheat-real/` and `docs/areas/ops.md` ("Batch jobs on GitHub Actions").
Do, from main (after #1157 merges, rebase your numbers on its rules; until then on main's): judge **5,000+ random clean players** (30
games each), **1,000+ improvers** (anchored and at the top, both reads), **1,000 new accounts**, **bullet 1+1 sides** (at least 500 players),
and **all marked players you can label** within Lichess's API limits, over the 40 runners (as many runs as it takes). Report: false reviews
and watches per 1,000 with 95% ranges at today's bars (by speed, rating band, within/past Maia's range), the tail fit redone, the 2nd/3rd
check's real max, bullet's own numbers (does any bar need a bullet setting?), and anything that should change (propose, don't change the
bars in this PR unless the data clearly says so; then say why). **Privacy, strict:** no names, ids, times or labels committed or uploaded
unsealed; batches run from a throwaway branch, never this PR's; the cache never committed (the #1155 rules: decision note
`2026-12-02-anticheat-real-games-fixes.md`). Branch `claude/anticheat-real-scale` from main; commit only the report, the decision note and
pipeline code changes. Push at each real step; `notes/pr-body.md` (full lane; numbers; checks changed old → new); four-line report. GitHub
Actions has a partial outage now (Dec 2, 18:00 UTC): workflow_dispatch runs, pull_request triggers don't; retry dispatches that fail.
Commits end only with `Claude-Session: <your session URL>`.
