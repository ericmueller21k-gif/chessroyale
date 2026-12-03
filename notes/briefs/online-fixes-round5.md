# #1194 round 5: delta review 3's fixes (review/online-audit-fixes-delta3: FIX FIRST)

Effort xhigh, full lane. Branch `claude/online-audit-fixes` (head 42e0dea5): commit on top, never rewrite. Read the review
(`git show origin/review/online-audit-fixes-delta3:review.md`) and its probes (E1-E3, `probe-harness4.ts`, `judge-marks4.ts`).

## The director's calls
1. **The cause first (Eric's "fix the cause")**: one shared fake engine server holding the container's real rule (more than 8 moves:
   null, as `containerScore` gives), used by every judges test, `judges-ring.ts`, `judge-audits.ts` and the marks sims. Four rounds
   missed M1 because every fake answered any number of moves. Better still if the 8 comes from one constant the container and the fake
   both read.
2. **M1, the request**: split a judges' request of more than 8 moves into groups of 8 that share an anchor move, as `serverAllMovesAt`
   does (no container change, no image push). Measure the added wait against `SERVER_WAIT_MS` and say it. This also covers a dispute's
   verdict, a lone check and a late answer's spot check (older than this PR; fix it here since the audits ride on it).
3. **M1, a refusal isn't a blip**: a 400 fails that job closed at once (no rest, no owed audit). An owed audit has a limit of tries
   (settings.ts, say 2) and then fails closed, so one can't block the rest.
4. **M2**: where audits are due and a referee is out, a failed verdict hands the job to the referee for its window (`kind: "referee"`);
   fall back only if it doesn't settle. The fallback's tie-break uses `jrng`, never a device's reported speed. Owing the verdict for blame
   is optional: do it if it's small.
5. **Nits N1-N3**: engine.md and the note say what's true.
6. Re-run the note's tables with the shared fake (one run, 2 seeds) and correct the note, engine.md and the PR body. E1-E3 become tests.

Push at each step; update `notes/pr-body-online-audit.md` ("Delta review 3 fixes"); report in 5 lines. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).
