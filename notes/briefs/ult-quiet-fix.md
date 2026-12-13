# Fix round: PR #1396, quiet around an ultimate (review findings)

Opus, effort xhigh (boss rules for every boss, solo and online). Continue on branch `claude/ult-quiet` (head 67eb8cd8; pull it, never
force-push). Read CLAUDE.md, docs/decisions/2026-12-13-ult-quiet.md, notes/pr-body-ult-quiet.md and this list. The reviewer's full text is
below in short; trace each before fixing. Eric's ask: no boss power the turn before its ultimate, while it's on the board, or the turn after;
on floors of several: "is there an ult on the board? If yes, wait."

1. IMPORTANT, a hang: Solo Boss alone with Hollow. Dark squares outlast Lights out's quiet; a wrong try putting out bulb 3 or 7 sets `forced`;
   solo.darkTry → pickTurn clears the timer → playStep("crowdPick") → the quiet holds the dark step (hollow.ts:389 has no `ultimate` flag;
   runner.ts:2237 dueStep) → null → score("") refused → the turn never ends. Fix at the cause: a step the turn cannot go on without (a forced
   move from the player's own tries) is never held. Add a flag for that (not `ultimate`) and audit every crowdPick/hisTurn step for the same
   need. Test: Hollow, Boss alone, forced set during Lights out: the turn ends.
2. IMPORTANT: quietAhead (bosses/base.ts:885) returns false for any boss with its own `rules.meter`, so Chandy's Dodge warning isn't seen a turn
   ahead: queenAim/lockOn show beside "warn", and the queenShot fires on the warning's turn (chandy.ts:1332, afterCrowdMove, no quiet check).
   Fix: for own-meter bosses that warn, use rules.meter(p, turn + 1, s) >= 1; and gate the queen shot. Test: Chandy's warning turn has no
   queenAim, lockOn or shot beside it.
3. IMPORTANT, director's call (Eric's words): on a floor of several, while any boss's window holds, other bosses' warnings and ultimates wait
   too (their meter stays full; the warning comes once the floor's window is over). boss-powers.ts:169 gates only the passive today. Dash's Rush
   (everyTurn checks t.quiet, not t.calm) the same. Keep it under `floorWide`. Test: Ginger's blizzard on turns 3 to 5, Boingo full: his
   warning and funhouse come only after Ginger's window.
4. LOW: the Stranger's Frostfire burn (stranger.ts:1049) can land inside another boss's floor window. Hold the burn a turn (as Grex's sparkler)
   so the settings comment (core settings.ts ~1877, "never firing inside it") is true.
5. LOW: Ginger's Super Freeze (ginger.ts:307) uses calmNow(b), not calmNow(b, true): it fires the turn before the warning. Use the look-ahead.
6. NIT: dueStep memoizes `calm` across bosses (runner.ts:2228): with floorWide false the focused boss decides for all; compute per boss. Pig's
   `asks` (pig.ts:1261) uses quietSoon while afterBossMove uses calmNow: use the same so the host doesn't compute a drag the server drops.
Tests to add (the reviewer's gaps): the Stranger's finisher and strike inside his window (solo and online); online, the turn after and the
look-ahead at his turn; one runner-level look-ahead test for a calmNow(b, true) hook.

Update the decision note (the floor call in 3, the never-held steps) and docs/areas/bosses.md. Run the boss kit, the touched bosses' unit tests,
typecheck, and e2e boss-smoke plus the Hollow and Chandy specs locally (port 8800, build-1194 browser links as notes/briefs/ult-quiet.md says,
under `flock /tmp/claude-0/e2e.lock`). Update notes/pr-body-ult-quiet.md (changed checks old → new). Push; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
