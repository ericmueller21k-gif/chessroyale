# Mode ranks PR 3: 50 v 50 recorded (Opus, xhigh, alone; the `ranked` lane; FULL lane)

Read `CLAUDE.md`, `.claude/agents/ranked.md`, `docs/areas/ranked.md`, `docs/ideas/mode-ranks.md` (all of it: §3 stored data, §5's PR 3
row, "Notes for PR 2 and PR 3", "Risks"), and the decisions `2026-11-27-mode-ranks.md`, `2026-11-29-mode-ranks-fixes.md`,
`2026-11-30-mode-ranks-sim.md`, `2026-11-30-mode-ranks-pr1b.md` (Eric's OK, Nov 30: a 1,200 last among 1,900s −16, equals −20).
PR 1 (#993), PR 2 (#1102) and PR 1b (#1104) are merged: the math is in `packages/core/src/mode-ranks.ts`, `MODE_RANKS` in settings.ts.

**Eric's rules (never change one; stop and report if a fix would):** one rank per mode; 50 v 50's RP from your placement and your
points a move, judged against the lobby's average (70% place, 30% points); real players outside your party only, none means no
change; 3 placements; a ranked leaver's seat taken by a bot at their level; last place loses RP; a ladder board for every ranked mode.

**The job (§5's PR 3):** 50 v 50 records ranks. The D1 table `ranked_modes` and `results.rp` (§3, a migration); the join snapshot; the
fresh-row compare-and-set write in the results row's own keyed batch (§3 "One write"; as `recordDuel`); leaves and the leaver bot at
its level; each player's `perMove` kept at every cut by the runner, with the "Notes for PR 3" fixes (counted moves per cut beside
`perMoveAt`, each entry keyed by its cut's `after`, or a test that a player cut at cut k has k + 1 entries); a `PAUSE_MODE_RANKS` kill
switch; account data (`ACCOUNT_STORES` download and delete, a guest's merge, `SCHEMA_COLUMNS` pinned) and the privacy policy's ranked
line; the results message's optional `rank`; `GET /api/ladder?mode=50v50`; the profile API's 50 v 50 entry. No screens (PR 5 shows
them), no Squads (PR 4). No backfill: everyone starts at Placement 0/3.

**Risks to respect (the design's):** 50 v 50's RP rests on the judge's scores from players' devices; the score part raises their
stakes. Ranked 50 v 50 stays off for players until `engine` and `fairplay` have looked ("no ranked launch until scoring is
trustworthy"): record behind the kill switch, on by a setting the director flips after their look. Say in the PR how it's gated.

**Prove it.** Unit tests for the write (a retry never counts twice; two of a player's matches ending close together both count, in
either order; `lastAt` never moves back), the leaver, the snapshot, the per-cut windows, the kill switch, the account stores; the
server's migration tests; the e2e of the 50 v 50 results (the touched specs). Typecheck. No fuzz.

**Lane: FULL** (stored data, a migration, accounts). The director adds the `full-e2e` label, runs an independent review and delta
re-reviews. The PR body (under 40 lines) lists every changed check old → new; no guard in `docs/rules/eric.md` may change.

**Finish.** Push to `claude/mode-ranks-pr3` at each real step; decision note `docs/decisions/2026-11-30-mode-ranks-pr3.md` (under 250
words; each call you made); `docs/areas/ranked.md` updated. PR body to `notes/pr-body.md` on your branch. Don't open the PR or wait on
CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
