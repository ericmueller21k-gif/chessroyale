# Item 6: fair-play trust gaps, the audit

PRs #1452 (lone word), #1453 (host faults), #1454 (queue per account), #1455 (Squads server top). Each has its own packet: notes/review/6-fp-*.md.

# Audit (ROADMAP.md, "Launch readiness" 7)

1. **A lone device's word where a reward rides on it: half done before tonight, the Squads half built.**
   - Main lobby (done): a host scoring alone unvouches the match, which then pays as a solo game, unranked (`packages/server/src/lobby.ts` `scores()` → `unvouch("the host scored a round alone")`; docs/decisions/2026-11-10-boss-and-lone-devices.md; `boss-check.test.ts` "one person alone: … unvouched, unranked, and its XP game is capped as a solo game's"). A lone judge's answer goes to the engine server before it's used (Dec 3, docs/decisions/2026-12-03-judges-audit.md; `judges-audit.test.ts`).
   - Squads (open): a party alone with bots got no rank and solo coins, but its placement crates were paid on its own app's word (Eric, Nov 10; `squads-lone.test.ts` "one person alone with bots: … paid as any placement"). **Built: claude/fp-lone-word.**
2. **A host whose boards fail `hostBoardOk` is counted: open.** `applyScores` only logged and flattened the board, every round. **Built: claude/fp-host-faults.**
3. **Judges drawn by measured speed: done since Dec 3 (#1194).** `LobbyCore.judgeDevices` draws by `measuredNps` (packages/server/src/judges.ts:175: the median of the device's last answer times; an unmeasured device counts as `defaultNps`; the claim is never read). Tests: `judges-audit.test.ts` "measuredNps: the claim is never read…" and "the lobby draws by its own measure: two devices claiming the top speed weigh as every unmeasured device does". Decision: docs/decisions/2026-12-03-judges-audit.md, "Pairs and speed". Not built. Some claims are still read, outside the bullet: Squads' `pickDevices` orders devices by the claimed class, and by the claimed nps as its last tie-break. `capable`/`deepNodesFor` read the claim, but deep checks on devices are off (`deepOnDevices` false). The tablet test (`computerLike`) reads it too. No branch changed ROADMAP's line for 3; **the director may mark it done.**
4. **The matchmaker's holds per account, not per ticket: open.** Crowd, raid and Squads tickets carried no account, so two presses made two tickets and two held seats. **Built: claude/fp-queue-account** (50 v 50s and raids fully; for Squads, only the line).
5. **Squads' engine server picks its own top moves; lone paying answers get a spot check: open.** A verdict scored only the devices' moves (`verdictMovesOf`). A token's or a brilliant's verdict settled "one" was used unchecked. **Built: claude/fp-squads-server-top** (TOP_CACHE and the main lobby's re-check are left out).

Built four: 1 (Squads half), 2, 4, 5. Bullet 3 needed nothing. Eric's bullets were left alone.

**Merging:** the branches merge pairwise cleanly, except **fp-lone-word + fp-squads-server-top**, which conflict in 3 files:
- `settings.ts` botWork: keep `loneSample`, one `loneExtra` and `spotWaitMs`.
- `squads-bots.ts`: one doc line on `loneMovesOf`; make it name both uses.
- `squads-lobby.ts`: the import (take the union) and `serverAnswered`. Keep both `~lone` and `~spot` handlers, each with its own `return this.pump(); }`.

I resolved that merge locally (not pushed): it typechecks and passes 175 Squads tests. `squads-do.ts` `serve()` is identical in both branches and merges cleanly. The impact map also shows claude/security-headers touching settings.ts.

**One ops note for the director:** lone samples (fp-lone-word) and spot checks (fp-squads-server-top) count on the day's checks row ("audit"), which the 50 v 50 audits also use. Where that row runs out, live audits fall back to verify-after replays, and Squads checks go unanswered: the answer stands and the crates are paid, as on main today. If lone Squads lobbies are common at launch, size `ENGINE_DAILY_SEARCHES` or `botWork.loneSample` with ops. The estimate is under 30 searches per lone lobby, not measured.

**Ops note (author):** lone samples (#1452) and spot checks (#1455) count on the day's "audit" checks row, which 50 v 50 audits also use. If it runs out, live audits fall back to verify-after replays and Squads checks go unanswered (the answer stands, crates paid, as on main today). If lone Squads lobbies are common at launch, size ENGINE_DAILY_SEARCHES or botWork.loneSample. Estimate: under 30 searches per lone lobby, not measured.
