# Mode ranks PR 2: measure (Opus, high, about 1 hour; the `ranked` lane)

Read `CLAUDE.md`, `.claude/agents/ranked.md`, `docs/areas/ranked.md`, `docs/ideas/mode-ranks.md` (all of it, above all §2, §5's PR 2 row
and "Notes for PR 2", and "Risks") and `docs/decisions/2026-11-27-mode-ranks.md` / `2026-11-29-mode-ranks-fixes.md`. PR 1 (merged,
#993) built the math: `packages/core/src/mode-ranks.ts`, `MODE_RANKS` in settings.ts.

**The job (§5's PR 2):** `packages/sim/scripts/mode-ranks-sim.ts` writing `reports/mode-ranks.md`. Simulated players with a true
strength play 50 v 50 and Squads matches through PR 1's own functions (no copies of its math). Report, per mode:
1. convergence from 1500 (matches until a player's hidden rating is within 100 of true; RP and tier after 10, 30, 100 matches);
2. the tier spread over a realistic field (how many in each tier; flag bunching);
3. Eric's three lobby cases from the design doc;
4. a party throwing for a friend (what the friend gains, what the throwers lose);
5. few real players (most of the lobby bots: "real players outside your party only, none means no change");
6. bot-heavy Squads: solo and duo squads against full ones (Risks 2: where a true 1800 settles each way);
7. the rounding at small shares ("Notes for PR 2": check symmetry at the shares the sim actually sees).
Then tune `MODE_RANKS`' weights in settings.ts only where the numbers call for it, each change with its before → after row. If the
math itself looks wrong (not a weight), stop and report: that's a PR 1 fix, not this PR's.

**Lane and budget:** targeted (ranked). Unit tests for any change to core (the touched package's tests), the typecheck. One sim run
at the final settings (plus one at the old ones for the before column). No fuzz. No stored data, no screens. Keep the report under
about 150 lines; the decision note (`docs/decisions/2026-11-30-mode-ranks-sim.md`) under 200 words; `docs/areas/ranked.md` gets a
short "measured" line.

**Finish.** Push to `claude/mode-ranks-sim` at each real step. Write the PR body to `notes/pr-body.md` on your branch (under 40
lines: what changed, player-visible: none yet, changed checks old → new, the key numbers). Don't open the PR or wait on CI.
Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
