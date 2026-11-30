## Mode ranks PR 2: measured

The design's PR 2 (docs/ideas/mode-ranks.md, section 5). `packages/sim/scripts/mode-ranks-sim.ts` → `reports/mode-ranks.md`: synthetic
players with a known true strength play 50 v 50s and Squads through PR 1's own functions (`crowdRanks`, `squadsRanks`,
`squadFillBotSkill`, `modePoints`, `squadShare`; Squads' real bracket). Two 50 v 50 readings: strength shows as little as the
rework's bots, or 4 times as much. About 80 s.

**What changed**
- `MODE_RANKS.crowd.fullField` 3 → 2 (the hidden rating's step; a full field's RP unchanged): rank correlation of hidden and true
  0.63 → 0.71 (`bots`), 0.95 → 0.96 (`wider`); with 10 real players 0.65 → 0.72. One other real player now moves half a match's RP
  (was a third: mean moved 6.5 → 9.8). Squads' `fullField` and `placeWeight` measured and left.
- The design doc's worked table recomputed with PR 1's code (only the hidden-rating column and the one-other-player row change).
- Decision: `docs/decisions/2026-11-30-mode-ranks-sim.md`; `docs/areas/ranked.md` gets a "Measured" line.

**Player-visible:** none yet (nothing is recorded until PR 3).

**Changed checks (old → new)**
- `packages/core/test/mode-ranks.test.ts`, "fewer real players, smaller moves": one other real player's full-result RP 7 → 10 (the
  test's name: "a third of a full field" → "half a full field"). No check removed.

**Key numbers** (reports/mode-ranks.md)
- Eric's cases hold: a 1200 among 100 super-strong players never loses more than 1 RP; settled, every case averages −1 to +2.
- Throwing never pays: the friend gains 0 to +1 RP a match, each thrower loses 14-15.
- Few real players: alone with bots nothing counts; 5 real players rank as well as 100 (0.62-0.72).
- Rounding at small shares: a lobby of equals makes or destroys −0.25 to +0.38 RP a member-match at shares 0.10-1. Symmetric enough.

**For the director (not weights; PR 1 / PR 4)**
1. 50 v 50's hidden ratings compress to the mode's luck (true 900-2100 settle within 1448-1561 `bots`, 1296-1737 `wider`), so its
   tiers bunch (76% Paragon). No setting spreads them yet: `modeRankSettings` takes only placements and points from MODE_RANKS, so
   Risks 3's "one settings edit per mode" needs a per-mode ladder scale first. And a seed on 1 v 1's scale makes strong players lose
   5-16 RP a match at the season's start until their rating drifts down.
2. Risks 2 is larger than modeled: a true 1800 settles near 1655 solo, 1679 duo, 1745 full (review: 1743 / 1766 / 1783).

Lane: targeted (ranked). Checks run: typecheck, core's unit tests (503 pass). The e2e fast check runs only the smoke set (`node e2e/ci-select.mjs`: no area spec uses what changed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtvdZYrQgETGpt5abY
