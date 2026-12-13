# PR #1396: move six e2e specs to the quiet rule's real order

Opus, effort high (spec edits around a boss rule; e2e timing). Continue on branch `claude/ult-quiet` (head 45d47af2 or later; pull, never
force-push). Read CLAUDE.md, docs/rules/eric.md (the guards), docs/decisions/2026-12-13-ult-quiet.md and notes/pr-body-ult-quiet.md.

Eric's rule (Dec 13): no boss power the turn before its ultimate (its warning's turn), while it's on the board, or the turn after. Six specs
assert a power beside a `?power=`-switched ultimate, which the rule now forbids. The previous helper traced each one's real sequence (verify
each before editing; the turn numbers below are its reading):
- boss-powers.spec.ts:563 Boingo online: PIE! → RAGE! on turn 2; FUNHOUSE! stays on turn 3.
- boss-powers.spec.ts:141 Ginger Freeze (GUARD, Eric's banner rule): turn 2 RAGE! alone; 3 BLIZZARD!; 4 THAWING!; 5 THAWED!; 6 nothing; 7 FREEZE!.
  Move the FREEZE! block, its banner checks unchanged, to after turn 6.
- hollow.spec.ts:458 Hollow online (GUARD, Eric's bulbs rule): Lights out first (lightsAt 2); the first cover after his quiet (about turn 5,
  verify). Move the dark-try block (-5, no bulbs online, unchanged) there; the points read -50 then -55.
- grex.spec.ts:143: turn 2 RAGE! alone; turn 3 ROMAN CANDLE; no sparkler inside the candle's window. Split the SPARKLER! checks (banner look,
  stage-1 tile counting 3) into a short test without ?power= (the sparkler on turn 2 by itself); the candle test drops p3.fire[0].stage.
- sawyer.spec.ts:140: warning 2, saw 3 to 7, after 8, cut on 9; raise the loop's bound to match.
- sawyer.spec.ts:435: the trigger's saw on turns 2 to 6, no split beside it, the cut after the saw (about turn 8); the tape-stage checks move with it.
Rules: every guarded check keeps its assertion word for word; only the turns around it move. Don't loosen a check or add a broad wait.
The two guards (Ginger Freeze, Hollow online) are edited for Eric's own new rule; the director is asking Eric's OK, and the PR won't merge
without it: put those two in their own commit so they can be reverted alone.
Run all six locally (their projects as tagged) plus e2e/boss-smoke.spec.ts, port 8801, build-1194 browser links as notes/briefs/ult-quiet.md
says, under `flock /tmp/claude-0/e2e.lock`. Add the six to notes/pr-body-ult-quiet.md's changed checks (old → new), marking the two guards.
Push; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
