# Mode ranks PR 1b: spread the 50 v 50 tiers, seed on the mode's own scale, Squads' bots (Opus, xhigh, alone; the `ranked` lane)

Read `CLAUDE.md`, `.claude/agents/ranked.md`, `docs/areas/ranked.md`, `docs/ideas/mode-ranks.md`, the decisions
`2026-11-27-mode-ranks.md`, `2026-11-29-mode-ranks-fixes.md`, `2026-11-30-mode-ranks-sim.md`, and PR 2's report `reports/mode-ranks.md`
(PR #1102, branch `claude/mode-ranks-sim`: base your branch on it, or on main once it has merged).

**Why now:** nothing is recorded yet (PR 3 records 50 v 50). Fix the math before it's stored. PR 2's sim found:
1. **50 v 50's tiers bunch.** Hidden ratings compress to the mode's luck (true 900-2100 settle within 1448-1561 at today's bot-like
   spread; 1296-1737 at 4×), so 76% land in Paragon. No MODE_RANKS setting spreads them: `modeRankSettings` takes only placements
   and points from MODE_RANKS. The compression is honest (one match says little), so don't fake skill: make **the tiers** fit the
   mode's own spread, a per-mode ladder scale (or spread) in MODE_RANKS, so the tiers divide 50 v 50's real range as 1 v 1's divide
   its own. "One settings edit per mode" (the design's Risks 3) should then be true.
2. **The seed.** A first placement seeded on 1 v 1's scale sits off the mode's settle point, so strong players lose 5-16 RP a match at
   a season's start until it drifts. Seed on the mode's own scale (e.g. map the 1 v 1 rating into the mode's range), so a
   settled player's first matches are near even.
3. **Squads with bots settle low** (Risks 2, larger than the review's model): a true 1800 settles near 1655 solo, 1679 duo, 1745
   full. Find the cause (`squadFillBotSkill`, the bot curve `botSkillForRating`, the share, or the tied places) and fix it there, so
   solo and duo settle within about 30 of a full squad's.

**Calls:** make each one yourself and record it in the decision note (`docs/decisions/2026-11-30-mode-ranks-pr1b.md`, under about
250 words). Eric's rules stand: one rank per mode, RP from placement and engine score against the lobby's average (50 v 50, 70/30),
Squads entirely on placement, a leaver's bot at their level, last place loses RP. If a fix would change one of those, stop and report.

**Prove it:** re-run PR 2's sim (`packages/sim/scripts/mode-ranks-sim.ts`) before and after; report the tier spread, the seed's
first-10-match RP for a settled strong and weak player, and the solo / duo / full settle points, with Eric's three lobby cases and
throwing still holding. Unit tests in `packages/core/test/mode-ranks.test.ts` for each fix (they fail on the old code). Typecheck.

**Lane:** targeted (ranked), xhigh: core math and settings, no stored data, no screens. No fuzz. One sim run per setting tried, the
final one in the report.

**Finish.** Push to `claude/mode-ranks-pr1b` at each real step. Update `reports/mode-ranks.md` (a short "PR 1b" section), the design
doc's affected lines, `docs/areas/ranked.md`. Write the PR body to `notes/pr-body.md` on your branch (under 40 lines: what changed,
player-visible: none yet, changed checks old → new, before → after numbers). Don't open the PR or wait on CI. Commits end with only
`Claude-Session: <your session URL>`, no model name. American English.
