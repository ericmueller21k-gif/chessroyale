Mode ranks PR 1b: fixes the math before PR 3 stores anything. Based on #1102 (PR 2). Lane: targeted (ranked), xhigh.

**What changed**
- **Each mode's `spread`** (`MODE_RANKS`, 50 v 50 9, Squads 1.05): the mode's expected score reads a rating gap that many times
  smaller (`modeExpected`, used by `fieldUpdate` and `modeMatch`). The hidden rating now settles on 1 v 1's scale, so the tiers,
  seeds and bot curve stay unchanged. It's one setting per mode, retuned from data after launch (settings.ts says how).
- **Squads' equal place counts as the expected result** (`squadPairScore`), not ½: the cause of bot-filled squads settling low.
- Not the ladder mapping the brief suggested: it would multiply each match's step by 9 (placements anywhere from Wood to Radiant).
- Sim: a settled field and its slopes, section 8 (the seed), a 1200 Squads probe at 4000 matches, fill bots unrounded.
- Decision: `docs/decisions/2026-11-30-mode-ranks-pr1b.md`. Report: `reports/mode-ranks.md` ("PR 1b"). Design doc and area page updated.

**Player-visible:** none yet (nothing recorded until PR 3).

**Before → after** (the same sim on PR 2's code, then this branch)

| | Before | After |
| --- | --- | --- |
| 50 v 50 tiers, `bots` (Wood → Radiant) | 0/0/24/76/0/0/0%, bunched | 6/13/26/30/18/6/1% |
| True 900 / 1500 / 2100 settle at | 1425 / 1492 / 1563 | 943 / 1505 / 2058 |
| Rank correlation after 100 (`bots` / `wider` / Squads) | 0.71 / 0.96 / 0.90 | 0.86 / 0.98 / 0.89 |
| Seed 1100 / 1900: placed; RP a match, first 10 | Gold / Paragon; +1 / 0 | Silver / Illustrious; +1 / 0 |
| Eric's cases as seeded: 1200 among 1900s (mean, worst) | +16, −1 | +1, −16 |
| Eric's cases as seeded: 1900 among 1200s (mean, worst) | −15, −41 | 0, −25 |
| Squads, true 1800: solo / duo / full | 1626 / 1709 / 1746 | 1780 / 1807 / 1796 |
| Throwing: friend / each thrower, RP a match | 0 to +1 / −14 to −15 | unchanged |

**For Eric:** a 1200 is still expected to beat 39% of 1900s in 50 v 50 (its luck), so last among them costs −16 (equals −20),
not −1. Settled lobbies already cost this before; the off-scale seed hid it.

**Changed checks** (`packages/core/test/mode-ranks.test.ts`; no guard tests)
- "100 super strong players": last ≥ −3 → costs less than last among equals (+ the old ≥ −3 at spread 1).
- "Strong player in a weak lobby": 10th ≤ 0 → below the same finish among equals (+ the old at spread 1).
- Loss catch-up, last place never gains, last among those who stayed, ties for last: now at spread 1 (the edge cases need a
  decisive gap). Same assertions; one added at the real spread (800 among 2300s).
- New (each fails on PR 2's code): spread in the expected score; tiers settle at true strength; seed near even; equal place as
  expected; a weak squad's 5th place never pays; solo / duo settle within 40 of full.

Checks: typecheck; core unit tests (509) pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsZR6QFhe4FX9DHy2S
