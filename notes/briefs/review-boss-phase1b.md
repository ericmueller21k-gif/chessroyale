# Review: boss phase 1 job B (#1083, `claude/boss-phase1b`). Opus, xhigh, read-only, full lane. About 1.5 hours.

xhigh: the request between the server and the host in every online boss battle; a bug stalls or breaks a live match.

Read `notes/briefs/rules-common.md`, the design (`git show origin/claude/boss-architecture:DESIGN.md`, 2 (a) and phase 1), the PR body
(#1083), its decision note, job A's note (`docs/decisions/2026-11-29-boss-steps-as-data.md`) and `docs/rules/eric.md`. Review
`git diff origin/main...origin/claude/boss-phase1b`. Hardest, in order:
1. Every online step, old → new: the request the lobby sends (candidates, roll, `any`, `pass`), the host's answer, the landing, the
   no-engine fallback, the pass guard's wait and every timer (moment lengths, the thinking minimum, timeouts) are the same for each of
   the 14 kinds, on a floor of one boss and of several. Lights out's `timed.begun` (a change to job A's runner): right online and solo.
2. Old tabs across a deploy: an old host (no `steps` in hello) never gets a generic step; a lobby with only old hosts lands the fallback
   at once (no stall); `upgradeStep` restores a record an older server stored mid-step for every kind. What if a host reconnects with
   a different hello mid-step?
3. Boingo's funhouse as `crowdMove` (two devices, random fallback): the same as before? The `x-` key for every step: can two steps'
   answers collide or an old answer land on a new step?
4. The tests: no check weaker; the parity check (826e950d) really compares net.ts's handler to each sheet's `answer`; the lobby tests'
   new `step` field carries the same values the old fields did.
5. The PR found three online specs tagged `@phone-only` that skip off the computer, so CI never runs them ("Hollow online", the
   gardener's "online: the meter…", "Boingo online"): confirm, and say what each would catch for this PR (don't edit them: one is a guard).
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/boss-phase1b-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. Run any test
you need, but no code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
