# World engine (#1333): fix the full run's two failures (Opus, effort high: the town's 3D engine)

PR #1333, branch `claude/world-engine` (head 70df2187, main merged in). **Not merged until Eric says go.** Its full run (48022843196,
`full-e2e` label) failed 2 of 1394, both on their retry too, both green on main, so both come from the engine:

1. `e2e/town.spec.ts:949` (phone), "Hollow's card …": at line 984 the card opened on his SECOND line, not his first. The test waits for
   `__townBossBack("hollow")` (he stands behind his home) and then taps his home (`townTap(page, "home", "hollow")`); a tap landing on
   Hollow opens his card, which says the next line too. Find out what the engine does differently: does `__townBossBack` mean the same
   under the engine (he's really behind the home and hidden from picking), does picking (WorldIndex) prefer him over his home, does the
   tap open both, or is the line advanced twice on one open? Fix the engine, not the test, unless the test reads an old-renderer hook.
2. `e2e/town-ranked.spec.ts:108` (phone), "two players found from two tables …": at line 123 `canvas.town-canvas` never gets
   `data-ready="1"` in 90 s (it exists, backend webgl, attribute null). Find why this page's town never finishes loading under the
   engine here (three pages at once? coming back to town from a game? a context lost? the sliced load stalling when the tab is in the
   background?). Fix the cause in the engine.

Read the shards' traces (artifacts of run 48022843196) first. Prove each: the failing spec passes locally (both projects where it runs),
`node scripts/impact.mjs --since` before pushing, typecheck, the unit tests you touch. A short note under the town page's "Neon's second
audit, fixed" (or a new line in docs/decisions/2026-12-08-world-engine-audit-2.md). Commit on `claude/world-engine`, no force. Commits end
with only `Claude-Session: <your session URL>`. Push, send_message to session_01JuCWRuPpvjpkJLcU3sM3cR (cause and fix for each, tests
run), stop. Don't open a PR. American English.
