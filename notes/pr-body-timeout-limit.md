## Timeout limit

Eric, Dec 3: "Either just make it so after a certain amount you just get, has to either just become random or you take a loss or
something. Because we have some allowance for it, but it can't be abused." Decision: `docs/decisions/2026-12-03-timeout-limit.md`.

**The rule.** In a game, the first `TIMEOUT_MOVE.safeAllowed` (2) timeouts get the safe timeout move; every later one gets a legal
move at random (no safety check), drawn by the same single seeded draw each site already used, so nothing drawn after it shifts.
Past `CROWD_MISSES.allowed` (the 4th) you're removed for being away. `timeoutRandom(n)` in settings.ts says which.

**Per mode.**
- **50 v 50:** a miss's pick goes by your own miss count (the 3rd is random); a team turn nobody picked goes by the team's count
  (`MatchState.timeouts` by side, `BoardRound.timeoutNo`, kept in the snapshot). Removal at the 4th miss as before.
- **Dash's flag on a time bank** (Boss alone, a party, the tower): his flags count the same way (`DashState.flag.no`); the 4th removes
  everyone still in (`awayOut`), so the battle is lost (solo: Boss alone shows the boss's win, a tower floor sends its leave; online:
  each member leaves as "afk", as in 50 v 50).
- **Squads:** a player's misses in a match count (Relay, Pairs; `SquadsMatch.misses`), the final's vote nobody picked counts per squad
  (`voteTimeouts`). No removal: the no-show rule already gives a seat to a bot after 3 misses in a row, and the result is the squad's.
- **Left as they were:** a raid's crowd on a move timer (the brief: "Boss raids where the boss's rule plays a nobody-picked turn:
  unchanged"), the old endings' final mover (not played since the rework), Classic (frozen until Eric's rework), a turn where someone
  called the God King who didn't come. Bots never time out.

**What players see.**
- 50 v 50's reveal: "Missed: a safe move was picked (1 of 3)", from the 3rd "Missed: a random move was picked (3 of 3)" (under
  380 px: "Missed: a safe pick (1 of 3)"). One count, toward removal, so the line stays whole at 320 px.
- Dash's dock on a time bank: "Out of time: a safe move was played (1 of 3)", then "a random move"; a raid's flag as before.
- Squads' final: "Nobody picked: a random move, Nf3" from the squad's 3rd.
- The Handbook: 50 v 50 says the removal at the 4th miss and that a team turn nobody picked is safe twice, then random; Squads says
  the same for your own missed moves. The internal handbook says the limit once (`timeoutLimit`) and on Dash's block.

**Checks changed (old → new).**
- `e2e/crowd.spec.ts`, "50 v 50's AFK rule (Eric, Nov 4) …" (guards Eric's AFK rule in `docs/rules/eric.md`; changed by Eric's own
  Dec 3 ask, and the rule's entry updated with it): expected lines "Missed: a move was picked for you (1 of 3)" / "Missed: picked for
  you (2 of 3)" / "Missed: a move was picked for you (3 of 3)" → "Missed: a safe move was picked (1 of 3)" / "Missed: a safe pick (2 of
  3)" / "Missed: a random move was picked (3 of 3)"; its name says the stage. The one-line, score, vote and removal checks are as before.
- `packages/chess/test/crowd.test.ts`, "50 v 50's misses (CrowdMisses, Eric, Nov 4) …" (also guards Eric's AFK rule): every miss's pick
  in `timeoutChoices` → the first 2 in `timeoutChoices`, the 3rd and 4th among the legal moves; its name says so. The score, tally and
  removal checks are as before.
- `packages/chess/test/timeout-move.test.ts`, "is one settings block …": `TIMEOUT_MOVE` gains `safeAllowed: 2`.
- `packages/app/test/dash-wired.test.ts`, "his name says Dash everywhere": `DASH_WORDS.flag` (a string) → `flag()`, `flag(1)`, `flag(3)`.

**Checks added.** `timeout-move.test.ts`: the limit's numbers; the random stage (every move allowed, `exclude` kept, one draw); Dash's
flag in the random stage (seeded); 50 v 50's limit (team counts 1-4 by side, each miss's pick by its own count, the 4th removes, the
same on a replay, kept by a restore). `dash.test.ts`: the limit on a time bank (flags 1-2 safe, 3rd random, 4th removes, seeded); a
raid's move timer unchanged. `squads-match.test.ts`: Relay and Pairs, 2 safe then random per player, counted in the match, seeded.
`squads-final.test.ts`: the vote nobody picked, per squad.

**Run locally.** Typecheck (all packages, e2e). Unit: core, server, app (5,824 pass), chess, anticheat, sim (1,949 pass with the crowd guard updated), the boss kit among them. e2e: `crowd.spec.ts` "50 v 50's AFK rule" on phone passed (1.3 min); the rest is CI's (`timeout-move.ts` is a shared foundation, so the whole suite runs).
