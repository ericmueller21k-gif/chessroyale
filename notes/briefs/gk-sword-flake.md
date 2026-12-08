# Flake on main: boss-side.spec.ts:473 "the God King whole inside every box…" (desktop, 2560 × 1440)

Main d1939782, run 48136502968: passed only on the retry, so main is red (CI rule: a flake on main is fixed at its cause, never hidden).
Error at boss-side.spec.ts:535: `2560 × 1440: his sword raised · Expected value: "raised" · Received array: ["idle"]`.
The test came in with #1337 (tower side r2, today). Pull the run's trace from the e2e-results artifact (shard with this test) first.

**Job (Opus, medium: one test flake, small investigation, a clear fix):**
1. Find the cause from the trace. Leads to check, not conclusions: at 2560 the sample loop reads the whole canvas every frame
   (getImageData plus a JS loop), so frames may be slow enough to miss a short "raised"; or "Play move" at the second size came
   when it isn't his turn to act (no raise at all); or the raise finished before `sample(2500)` started.
2. If the game is right and the test is wrong, fix the test (the check must still fail on the bug it guards: the God King cut off
   on the right, menu not above him). If the game is wrong (Play move does nothing), fix the game and say so plainly.
3. Prove it: that test ×20 on desktop (`--repeat-each 20 --project desktop -g "whole inside every box"`), under the shared e2e lock;
   typecheck. Nothing else.
4. A decision note of about five lines in docs/decisions/; the PR body in notes/pr-body.md (what changed, checks changed old → new),
   at most 40 lines.

Branch: claude/gk-sword-flake from origin/main. Push work in progress at each real step. Commits end only with the
`Claude-Session:` line, no Co-Authored-By. Don't open a PR; send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR)
with the head and a short summary, then stop. American English.
