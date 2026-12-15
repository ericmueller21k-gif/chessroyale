# PR #1433 review fixes (Opus, high; boss lane; same branch)

Effort: high: shared boss animation timing.

The quick review of #1433 (notes/review-smudgy-taken-paint.md on claude/director-notes; read it whole) found no High. Fix on branch
claude/smudgy-taken-paint (pull it first), in this PR:
- M1: `whole` accepts up to LATE_CUE_MS (1000 ms) of lateness, but Smudgy's hold leaves only ~400-580 ms, so his move can land mid-drip.
  Make the two agree: the simplest sound fix (cap `whole`'s replay by what the owner's hold leaves, or lengthen rookTaken.total so the
  hold covers a whole late drip). Say which and why in the PR body.
- M2: cues passed over within a run have no lateness cap (framesSince's first two branches): back from a background tab, the run's
  remaining cues play seconds late, stacked. Fix it in framesSince (skip frames older than now − LATE_CUE_MS) so sprites and board
  effects both get it; add a unit test (sprite-cues.test.ts).
- L1: boardFrames allocates a Map, an array and a string per item on frames where nothing changes: make the no-change frame allocate
  nothing (the rule), or say in the PR body why it can't cheaply.
- L2 and the nit: correct the PR body's think-floor line; give smudgyTurnMs its own doc comment and SMUDGY_FX its own back.
Prove: the unit tests you touch, typecheck, and smudgy.spec's drip check under load (4 busy loops) 5 runs. Push to the same branch.
Update notes/pr-body-smudgy-taken-paint.md (at most 40 lines) on claude/director-notes and report in under 10 lines with
send_message to "@parent". About 45 minutes. No second review.
