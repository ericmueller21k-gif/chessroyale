# Main red, Dec 11 (third, second test): the town's rides test timed out (fix at the cause)

Main's run on 8c636e3d (#1357's merge: e2e test setup only, no game code) passed only on a retry of `e2e/town.spec.ts:1502`
[phone] ("rides (Oct 31; Nov 1, every boss's): your pawn sits on its ride ... another rider as others see them"). Run 48752321158,
shard 3, job 149871157144. The failed try hit the 300 s test timeout (no assertion error). First sighting of this test: not in the notes
or the Dec 10 sweep. Related known issues (read, don't assume): an 18 s main-thread stall on a town page on CI's phone project
(STATUS, Dec 9); multi-page town specs that keep idle towns running (SMALL.md); town specs +46-69% slower since the world engine's
loading curtain (notes/pipeline-audit-2026-12-10.md, H1). While main is red, only fixes for it merge.

Question first: where did the 300 s go? Read the failed try's trace (artifact e2e-report-shard-3 of run 48752321158): which step
stalled, on which page, and for how long; whether it was waiting on the game (a ride that never loads or a tag that never shows: a real
bug) or the test (a wait that can never be met, two towns starving a software-GPU runner). Prove it with a reproduction (a CPU
throttle, `--repeat-each`), not by inference. Fix where the cause is. If the cause is shared by other multi-page town specs (idle towns
not held), fix it once in `e2e/helpers.ts` rather than in this one test. Never raise the timeout as the fix.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names; before pushing, `node
scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about how long it saved or cost you.

Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/rides-timeout-flake origin/main`. Push at each real step.
PR body (at most 40 lines: the cause, the fix, the proof, changed checks old -> new) in `.pr-body.md`; a decision note of about five
lines; stills (if any) on a `stills/rides-timeout-flake` branch, never under docs/. Commit and push `.pr-body.md` and `.done` when
finished; don't open the PR. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Never skip, weaken or quarantine a
test. Commit messages end only with your Claude-Session line. American English. Effort: high (test infrastructure and the town's
loading). Report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message.
