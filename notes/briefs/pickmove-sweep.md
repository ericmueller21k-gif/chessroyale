# Sweep: e2e tests against a boss pick their moves with the shared `pickMove` (Opus, medium, about 45 minutes; light lane)

**Why (fix the cause, Nov 13 rule):** twice now an e2e test's own move plan let a boss mate it mid-test and main went red: recluse's
a-pawn (Nov 20, which made `pickMove` in `e2e/helpers.ts`) and Boingo's pie (Nov 30, #1105: 4.h3?? Qxf2#, fixed by routing through
`pickMove`). Read `CLAUDE.md`, `.claude/LESSONS.md`, `pickMove` in `e2e/helpers.ts` and #1105's diff (`e2e/boss-powers.spec.ts`
around "the shared picker") and `docs/decisions/2026-11-30-flake-pie.md`.

**The job:** find every e2e spec that chooses your move itself while a boss (or engine) plays the other side and the game can end
(grep `legal.find(`, `legal.filter(`, `moves({ verbose: true })[0]`, plans of move strings; start with alfil, dash, stranger,
boss-powers, banner-time, squads-replay, squads-three-boards, judges, votes, perf). For each: if the boss could mate before the test
is done, route the pick through `pickMove` (its `allowed` and `prefer` keep the test's own choice first), as #1105 did. Leave a pick
that can't end the game (no boss, a fixed position, a one-move check) alone and say why in one line. No expectation changes; never
loosen or skip a check.

**Prove it:** the typecheck (it covers e2e); each spec you change, on its project, once (`--retries 0`) under the shared e2e lock.
No repeat marathons.

**Finish:** push to `claude/pickmove-sweep`; a decision note of about five lines (`docs/decisions/2026-11-30-pickmove-sweep.md`) and
one line in `.claude/LESSONS.md` ("a test that plays against a boss picks its moves with `pickMove`"). PR body to `notes/pr-body.md`
on your branch (under 30 lines: each spec, changed or left and why). Don't open the PR or wait on CI. Commits end with only
`Claude-Session: <your session URL>`, no model name. American English.
