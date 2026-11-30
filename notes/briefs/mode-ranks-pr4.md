# Mode ranks PR 4: Squads recorded (Opus, xhigh, alone; the `ranked` lane with the director; FULL lane)

Read `CLAUDE.md`, `.claude/agents/ranked.md`, `docs/areas/ranked.md` ("Mode ranks", as PR 3 left it), `docs/areas/squads.md`,
`docs/ideas/mode-ranks.md` (all; §5's PR 4 row, "Risks" 2), the decisions `2026-11-27-mode-ranks.md`, `2026-11-29-mode-ranks-fixes.md`,
`2026-11-30-mode-ranks-sim.md`, `2026-11-30-mode-ranks-pr1b.md` (Squads' equal place as expected), `2026-11-30-mode-ranks-pr3.md`
(how 50 v 50 was recorded: follow the same shapes). PR 3 is #1111 (merged): copy its patterns, don't invent new ones.

**Eric's rules (never change one; stop and report if a fix would):** one rank per mode; Squads' RP "entirely on your placement"; real
players outside your party only, none means no change; 3 placements; a ranked leaver's seat taken by a bot at their level; last place
loses RP; a ladder board for every ranked mode.

**The job (§5's PR 4):** Squads records ranks through `squads-do.ts` (its `ranked: false` goes, behind the gate), a squad's strength from
the join snapshot (`squadStrength`), ranked fill bots at `squadFillBotSkill`, each person's share (`squadShare`), leaves (the worst place
the squad could still finish, `worstPlacement`, teammates keep the squad's), `GET /api/ladder?mode=squads`, the profile's Squads entry,
the results answer's `rank`. The same `ranked_modes` table (mode 'squads'), the same compare-and-set write in the result's batch, the
same `MODE_RANKS_LIVE` gate (a `squads` flag, off) and `PAUSE_MODE_RANKS`. Account data already covers `ranked_modes`; check it does
for Squads rows. No screens (PR 5).

**Carry from #1111's review (fix here, with a test each):**
- **N1:** `recordResult` drops the rank part (the rank write and its `IS_MINE` guard) when `r.lobby` fails `/^[A-Z2-9]{5}$/`, so each try
  would insert another result row. Make it impossible: `recordResult` throws when given a rank but no lobby part, or the rank write
  sends such a code to a plain write. Check Squads' lobby codes pass the same test.
- **N2:** `keepModeSeat` keeps a record without re-checking the phase after its D1 await; add the check (a seat taken as the match
  starts keeps none). Two first hellos from one account at once (two tabs) can both count: guard it (one record per account).

**Prove it:** unit tests for the Squads write (retry never twice; two matches in either order; teammates' shares; a squad of one with
bots; a leaver's worst place, teammates keeping the squad's), N1 and N2; the store's migration and account-data tests; the touched
e2e (Squads results). Typecheck. No fuzz. Re-run PR 2's sim's Squads section once if you touch the math (you shouldn't need to).

**Lane: FULL.** The director adds `full-e2e`, runs an independent review and a delta re-review. PR body under 40 lines, every changed
check old → new; no guard in `docs/rules/eric.md` changes.

**Finish.** Push to `claude/mode-ranks-pr4` at each real step; decision note `docs/decisions/2026-11-30-mode-ranks-pr4.md` (under 250
words, each call); `docs/areas/ranked.md` and `squads.md` updated. PR body to `notes/pr-body.md` on your branch. Don't open the PR or
wait on CI. Keep lean: big output to files, read tails. Commits end with only `Claude-Session: <your session URL>`, no model name.
American English.
