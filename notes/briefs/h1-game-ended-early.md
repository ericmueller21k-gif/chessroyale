# H1: "the game ended a move early", at its cause (Opus, high)

Effort high: test harness and timing, not game rules. Targeted lane. Branch `claude/h1-game-ended-early` from origin/main. Time box about
an hour. Background: `notes/pipeline-audit-2026-12-07.md` ("N3", "H1") on `claude/director-notes`.

## The problem
Five e2e specs have each flaked once with the same shape: they poll `match.phase.kind` for "play" after a reload or a power, and read
"results" because the game already finished. boss-powers.spec.ts:379, recluse.spec.ts:116, zebra.spec.ts:89 (Nov 30); pig.spec.ts:260
and xp.spec.ts:568 (Dec 4). Five spec-by-spec flakes with one shape is CLAUDE.md's "fix the cause" case.

## Do
1. Read-only first: read the five tests and what they share in `e2e/helpers.ts` and the debug params (bot pace, boss reply, clocks,
   short games). Find what lets a short game end before the test looks. Write the cause in two or three sentences before changing code.
2. One fix at the cause: in the shared harness or the debug params (for example a game the tests set up can't end until the test lets
   it), not five spec edits, and never a longer timeout or a retry. Keep what each test proves unchanged.
3. Show it: run the five specs locally under the shared e2e lock, and if you can reproduce the early end (e.g. with a slowed page or
   `--repeat-each`), show it failing before and passing after. Run only those specs, not the suite.

## Rules
No guard test of Eric's rules may change without his OK (docs/rules/eric.md lists them); if the fix needs one, stop and say so.
`node scripts/impact.mjs` before and `--diff` before pushing. A decision note of about five lines. PR body in `notes/pr-body.md` ON YOUR
BRANCH (at most 40 lines: the cause, the fix, the specs run, changed checks old → new). Commits end only with `Claude-Session: <your
session URL>`, no Co-Authored-By. American English. Push, then stop: the director opens the PR.
