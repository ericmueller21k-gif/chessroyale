# Fixes: boss phase 1 job B (#1083, `claude/boss-phase1b`). Opus, xhigh, alone. About 1.5 hours.

xhigh: the request between the server and the host in every online boss battle; a slip stalls or breaks a live match.

Read `notes/briefs/rules-common.md`, the review (`git show origin/claude/boss-phase1b-review:REVIEW.md`), the PR body (#1083) and its
decision note. Work on `claude/boss-phase1b` (check it out from origin; main is merged in). Fix, in the same PR:
1. S1: `upgradeStep` also upgrades a step whose answer is held for the thinking minimum (`bossPending` set). A lobby test beside "a step
   asked by an older server" with the banner hold (the review's failing case: Big Boy's bounce after a queen taken).
2. S2, at the cause: one rule in `pickHost`/`hostNow` ("can answer what's asked now": `steps` while a step is asked), so every caller
   (disconnect, leave, connect's re-hosts, `stepHost`, `bossTimeout`) is step-aware and the per-call `can`s go; `reaskBoss` adds a device
   to `asked` only once it was sent the request. A lobby test with the review's failing case (Boingo, one device with `steps` and one
   without, the first disconnects mid-funhouse: no strike for the old tab, the request re-sent at once to a device that answers steps).
3. Nits N1-N4 and N6: the four test checks that can't fail (read `f.step.ask`; the Carrot Patch's exact `step`); the timed verdicts land
   with their kind; `NetBossStep.pass` called informational (or dropped if nothing reads it) and the misplaced comment moved; `connect`'s
   `steps` defaults to `false` (tests pass `true`); the load test's player says `steps: true`. Leave N5 (job C) and section 5 (the
   director takes it to Eric).
Prove it with typecheck, the server and chess unit tests, and job A's trace (`boss-steps-trace.ts`, sha256 `cf67f2c3ccc33514…`) still
identical. No e2e run needed unless you touch the app or a spec. Update `.pr-body.md` (at most 40 lines; "Changed checks" old → new).
Push with `.done` (one line); check `git ls-remote`; stop. No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with
`Claude-Session:` and your link.
