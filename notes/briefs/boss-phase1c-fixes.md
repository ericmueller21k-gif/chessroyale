# Fixes: boss phase 1 job C (#1086, `claude/boss-phase1c`). Opus, xhigh, alone. About 1.5 hours.

xhigh: solo boss battles and the Battle Tower on every boss; a slip breaks a solo match or its pacing.

Read `notes/briefs/rules-common.md`, the review (`git show origin/claude/boss-phase1c-review:REVIEW.md`), the PR body (#1086) and its
decision note. Work on `claude/boss-phase1c` (check it out from origin; main is merged in).
**The director's call (record it in the decision note):** job C changes nothing a player sees. The review's S1 found the new step
thinking moves five tower floors (not one), and its S2 that `stepTurn` holds Birdie's moments without anchoring them (a reload in the
hold waits it again). So `stepTurn`'s thinking goes back to exactly what `main` did per step: the bounce waits the holds (not Grex's
burn), Alfil waits his own landing, the hop, the Carrot Patch, the Repaint, the watering and the queen lock `bossThinkMs(snap)` alone.
Put it on the sheets as data (for example a step's `thinkHold`: "holds" / "own landing" / none), not by name in solo. Then S2 doesn't
arise (no new hold in `stepTurn`); say so, or anchor as `bossTurn` does if the bounce's hold already needs it on `main` (check: if it's
pre-existing, note it for the follow-up, don't fix it here). Prove it: the solo trace (`solo-steps-trace.ts`) identical to main's for all
99 battles (`a014dcd7…`), plus the review's five floors (Chub & Chirp + Birdie, Alfil + Folio twice, Folio + Chandy, Alfil + Birdie)
identical on main and here.
Also: N1, the trace isn't hermetic: isolate each battle if it's simple (a fresh module graph or worker), else say so in its header and
in the PR; N2, the PR body's wording; N3, write the aliases follow-up (what they skip next to the API, `finishRush`'s `only` with Dash
out of focus) in the decision note. Leave the solo-vs-online timing (S1's "at the cause": one rule in `bossTurnHoldMs` that a hold a
step's thinking played this turn doesn't hold again) for the director's queue.
Prove it with typecheck, the app, chess and server unit tests you touch, job A's trace (sha256 `cf67f2c3ccc33514…`) and the solo trace
above. No e2e needed unless you change more than the thinking. Update `.pr-body.md` (at most 40 lines; Player-visible: none).
Push with `.done` (one line); check `git ls-remote`; stop. No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with
`Claude-Session:` and your link.
