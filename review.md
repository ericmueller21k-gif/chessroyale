# Delta review: #1129 after the review's fixes (`76455a5a..bad0ca70`, head `d790d4e6`)

Read-only, full lane. **Verdict: merge once CI is green (still running at `d790d4e6` when I finished). Nothing blocks; two test nits can follow.**

**Every fix is guarded (revert probes, 25 `squads-fairplay` + 29 `squads-lobby` tests).** Reverting M1 fails 2 tests. Reverting M2's rule that the
pickers' own parties are never asked fails Repro B's test. Reverting m1, m2, m3, m4, any of m5's three parts (accounts only, the trim, nothing
noted after the write) or the hold fails exactly its own test. At head, the typecheck and the 20 Squads and fair-play files (288 tests) pass.

**N1 (nit): M2's `by` has no test of its own.** With `trustedFor` reverted to read `job.answers`, all 54 tests still pass. It's a backstop now:
the pickers' parties are never asked and never referee, and a reused bot job gets a copy of `answers`. So `by` changes one case: a bot job
that a picker's party device answered late, before the half resolved, can now be reused. Before, devices were asked instead. Both are safe.
Add a test for that case, or call `by` a backstop in the PR body.

**N2 (nit): the e2e doesn't reliably reach the hold.** When Ann's board had bot work (her bot partner), `askFair` reuses it, so her top-move
pick is recorded during the half's resolve, before her `leave` can arrive. The PR body's "goes in only through the new hold" overstates this.
The unit test ("a result waits while…") is the real guard: it fails without the hold.

**The closing lobby's hold (96e5f512) can't stall a lobby or drop a reward.** It touches only the reward queue. A close waits at most
`fairHoldMs`, with an alarm at `heldUntil`. A close falls due inside a hold only after a wrap-up (`keepMs` 0), and a wrap-up needs nobody
present. With nobody present, no device is up, `fairOpen` is false and nothing is held. A normal end keeps results for 15 minutes.

**New this round, no action needed:** a fair job's referee is now idle-only (`referee()`). With no engine server and no idle outside device,
a disagreement falls back at once. That's rare, and it drops finds and misses alike.

**Stored data is safe.** The new fields are optional (`by`, `queuedAt`, `fairStrikes`, `pickers`, `lateChecks[].fair`). A job in flight at
deploy that has no `by` reads as untrusted, so nothing is recorded and nothing is recorded wrong. The trim bumps `fairV`, and the put after
the write stores it.

**The merge (d790d4e6) kept both sides.** Its one conflict was the unit-test list in `docs/areas/fairplay.md`. Main's side changed only 1 v 1
files, not core's or the server's `fairplay.ts`, and `fairHoldMs` is intact.
