# Brief: four flaky e2e tests, fixed at their cause (Dec 19)

Main turns red when a test passes only on its retry. Each of these did, on main or a PR, today. Fix each at its cause (CLAUDE.md "Fix
the cause, not add a checker"): never a longer wait, a retry, a skip or a looser assert that stops checking the thing.

1. **e2e/dungeon-tokens.spec.ts:208 "a hop mid-step"** (main a68d8658, phone). It samples rAF frames during a pawn step and expects
   one with `z > 0.05`. A slow runner draws few frames and can miss the hop. This is the same class as #1554 (the ride test): check
   each drawn frame against its step progress (`t`, as `youShown` now carries for a ride; add it for the pawn), so the hop's height at
   that `t` is what's asserted. Then sweep this spec and `e2e/town*.spec.ts` for any other assert that needs a frame to have been
   drawn at a moment, and fix those the same way. `.claude/LESSONS.md` has the rule ("Never assert how many frames were drawn").
2. **e2e/chat.spec.ts:81** (main 6da63728, desktop): timed out at 540 s at line 258 waiting on the
   `.qchat-side .qgroup-lines.emoji` "Send brilliant" button after the phone pressed Back. Find why it never showed: a race in the
   test or a real bug in the chat panel.
3. **e2e/scoresheets.spec.ts:33** "the walrus's Forge (Dec 17)" (PR #1552's run, phone). Read the trace from that run's artifacts
   (`gh api` the run's e2e-report artifacts), and find and fix the cause.
4. **e2e/languages.spec.ts:125** (main ee2671c7). Duet's diagnosis (branch claude/duet-notes, to-director.md, 04:17 UTC entry):
   `boxes()` calls a screen settled once its element count holds for three reads 300 ms apart, but Settings' late sections wait on
   the server, so one language can be measured before they arrive and another after. Make it wait on the cause: a `data-settled` mark
   on Settings once its account answers are in, which the test waits for. This is a guard test (docs/rules/eric.md): change only how
   it waits, never what it checks, and say so in the PR body.

## Rules
- Opus, effort high. Branch `claude/flakes-dec19`, one commit per flake. Run each fixed test 5 times locally, on the project it
  failed on (`--repeat-each 5`), under the shared e2e lock. Where you can, show the old test failing with the CPU slowed (CDP
  `Emulation.setCPUThrottlingRate`) and the new one passing.
- Add a line to `.claude/LESSONS.md` only if a new kind of cause turns up.
- Push at each real step. Don't open a PR. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: each
  cause, each fix, the checks changed (old → new), and a PR body file outside docs/.
- Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars or read auth files. Write in
  American English. Aim for about two hours.
