# Fix main's flaky test: Boingo's Boss Crate "it teased (?tease=shoot)" (Opus, effort high: animation timing)

Main's run on 31082877 (Dec 8, after #1329, the tower side panel) passed only on the retry of one test, which turns main red:
`e2e/shop.spec.ts:1686` (project phone), "Boingo's Boss Crate bought in his Funhouse …", failing at shop.spec.ts:1774:
`expect(frames.some((f) => f.tease), "it teased (?tease=shoot)").toBe(true)` (Received: false). Run 48006578517 on GitHub Actions
(the `result` job lists it; its trace is in that shard's artifacts).

Fix it at its cause (CLAUDE.md "Fix the cause, not add a checker"): find why, in some runs, the watched frames never carry the stage's
`data-tease-*` (e2e/helpers.ts `watchOpening`, ~1242-1290; crate-open/CrateOpenStage.tsx and crate-open/tease.ts; the `?tease=shoot`
URL switch). Likely suspects, check each: the tease dataset set after the frames stop being recorded, the URL flag lost on a navigation,
or a race between "Open now" and the watcher. Fix the game if the game can fail to tease; fix the test only if the game is right. Never
loosen the check, skip, or quarantine.

Proof: before the fix, run that one test about 20 times (`--repeat-each 20 --project phone`, under the shared e2e lock) and count
failures; after, 20 more with 0. If it never fails locally, say so and fix from the trace and the code, explaining the race.

Branch `claude/boingo-tease-flake` from main. Small decision note (about five lines) in `docs/decisions/`. Run
`node scripts/impact.mjs --diff` before pushing. PR body (what changed, the before/after counts, checks old → new) in
`notes/pr-body.md` on your branch, push, then message the director (send_message to session_01JuCWRuPpvjpkJLcU3sM3cR) and stop.
Don't open a PR. Commits end with only `Claude-Session: <your session URL>`. American English. Lane: targeted.
