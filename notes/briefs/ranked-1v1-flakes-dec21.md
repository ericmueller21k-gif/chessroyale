# Brief: two ranked 1v1 e2e flakes, fixed at their cause (Dec 21)

Both passed only on retry in #1587's full run (head dda20ff10, e2e run 50728811678, phone project). #1587 (the Snowman) doesn't touch
ranked 1v1; they're latent. Eric's rule (Nov 13): fix the cause, never hide a flake (no added retries, no longer timeouts without a
reason, no skips). Read `.claude/LESSONS.md`, docs/areas/ranked.md and e2e/ranked-1v1.spec.ts first.

1. `e2e/ranked-1v1.spec.ts:325` ("the start: the vote's result, the countdown, and your lines from your pawn"), failing at :366:
   `expect(r.y).toBeGreaterThanOrEqual(z - 1)`: Expected >= 287.536, Received 287.427 (a line's box 1.1 px above the vote zone's bottom).
   Decide: a real overlap the app should never draw (then fix the layout so the lines sit below the zone at every key size), or a
   sub-pixel rounding the check shouldn't count (then say why it is sub-pixel and not a moving element: e.g. the zone still settling).
2. `e2e/ranked-1v1.spec.ts:814` ("the stage: ... the opponent's pawn, name and rank arrive on the right"), failing at :849:
   `.dv-st-you .dv-st-name` on Bo's page didn't read "Bo Stage". The versus moment holds 2.5 s; on a slow runner it can be gone before
   the read (the same family as Nov 28's :529 desktop fix). Find what Bo's page shows when it fails (from the CI trace if you can get it:
   `gh api repos/ericmueller21k-gif/chessroyale/actions/runs/50728811678/artifacts`; else reason from the code), and fix it at its cause:
   e.g. record the stage's names as they appear (the spec's watchSpans helper) instead of reading after the fact.

Rules: lane: test-only or a small layout fix → targeted. Opus, effort high. Branch `claude/ranked-1v1-flakes-dec21` from origin/main.
Locally run only this spec (both projects, under `flock /tmp/e2e.lock`, `--trace off`), a few repeats of the two tests
(`--repeat-each 10`), ideally also with CPU throttled. Note in docs/history/lessons.md only if a new lesson. No decision note unless you
change app behavior (then about five lines). If a check changes, list it old → new. Push; don't open a PR; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the cause of each, the fix, the repeats run, and a PR body file path. Commit
messages end only with the `Claude-Session:` line, no Co-Authored-By. Never force-push. Never print env vars, list processes or read auth
files. American English. Aim for about an hour.
