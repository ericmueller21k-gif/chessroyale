# Review: #1246, claude/audit-engine-small (9a618118)

**Verdict: fix first (small): the shared fake of the engine container (`packages/server/test/engine-fake.ts`) still searches every request its caller gave up on, so the container's new rule is one no test or sim sees (E1, LESSONS.md's Dec 3 rule).** The container change and the clock fix are right.

Independent review, full lane (fair play). I read the diff before the decision note and the triage, then checked them against what I found.

## What I ran

- `npx tsc` for anticheat and server: clean.
- `npx vitest run packages/anticheat` with the server's `engine-server.test.ts`, `fairplay-duel-detection.test.ts` and `engine-queue.test.ts`:
  8 files, 212 tests, all pass. The whole server suite on the branch: 140 files, 2,413 tests, all pass.
- The fix reverted (`engine/server.mjs`, `duel-fairplay.ts` and `engine.ts` from main): all three changed tests fail. Main's `server.mjs`
  has no `ENGINE_PORT`, so the queue test could fail there just by not reaching the container; I also removed only the one line that
  skips an expired request, kept everything else, and the queue test fails on exactly that (B answered 200 with moves instead of 503
  "expired").
- None of the touched tests guards a rule in `docs/rules/eric.md`. Two checks changed, and the decision note lists both: `duelClocks`'
  old expectation, and the rapid timing scenario's slow opening (10 moves to 11, so its bank still falls from 50 s).

## What holds

- **The container's queue** (`engine/server.mjs`): a request carries `within`, its caller's wait, and the container answers 503 without
  searching one whose turn comes after `arrival + within` (capped at 120 s). `serial()` chains with `then(fn, fn)` and catches each run,
  so a thrown "expired" never stalls the requests behind it (the test's third request is searched). Every caller goes through
  `containerScore`, which now sends `within: timeoutMs`; the largest is `PHASE2_FAIR_MS`, 60 s, under the cap. The deadline counts from
  the request's arrival at the container, a little after the Worker sent it, so the container can only search a moment too long, never
  skip a request someone still waits for. The Worker's race has already given up by the time a 503 comes, so the 503 is never counted
  as a failure. An older Worker sends no `within` and is searched as before; an older container ignores it.
- **The startup race** isn't one, as the triage says: `uci` and every `setoption` are written to Stockfish before any request can be
  read, and Stockfish reads its input in order.
- **`duelClocks`** now matches `duel/rules.ts` exactly: the clocks run from ply 2 (`clocksRun`: two moves made), and a timed move is
  `max(0, clock − think) + increment`. Timing's watch is off (`watch: null`) and its `clean` numbers come from outside games
  (`reports/anticheat-real.md`), not from `duelClocks`, so no calibration moves with this fix.

## Findings

### E1 (fix first, small). The shared fake still searches requests nobody waits for

`packages/server/test/engine-fake.ts:24-45`. `ContainerQueue.search` always charges a search, and `onQueue`'s comment says "Every group
runs either way: the container never stops a search its caller gave up on." After this PR the container does stop them. LESSONS.md ("A fake
engine container with no limits, twice", Dec 3, #1194) says every test and sim answers through this one fake and "a limit the container
gains is added there first. A rule the fake doesn't hold is a rule no test can see." `docs/areas/engine.md` (as changed here) also says the
fake holds the container's queue.

Scenario: in `engine-queue.test.ts`'s T2, a third request behind two split requests runs out. In the fake its three groups still take
about 4 s of the queue, so a fourth request behind it waits for them; on the real container they're skipped and the fourth is answered
sooner. The judge sims that use the fake (`many-judges.ts`, `judge-marks.ts`, `judge-audits.ts`) see a slower queue than the real one
under bursts, which is exactly where this fix matters.

Suggested fix, in the fake:

```ts
search(at: number, nodes: number): number | null {
  const start = Math.max(at, this.free);
  // (engine/server.mjs, Dec 4: a request still queued past its caller's wait is answered 503 with no search.)
  if (start >= at + ENGINE_SERVER.requestMs) return null;
  this.free = start + searchMs(nodes);
  return this.free;
}
```

`onQueue` then treats a skipped group as not in time, and its comment says so. Add one check to `engine-queue.test.ts`: a request behind
one that ran out is answered as if the run-out one weren't there. The sims don't need a new run for this PR.

### E2 (nit). The queue test's margin

`packages/server/test/engine-server.test.ts`, "the container's queue": A searches for 600 ms and B, sent 50 ms after A, waits 100 ms. If a
busy runner delays B's arrival until A's search has ended, B is searched at once and the test fails. That needs a stall of over half a
second between two requests, so it's unlikely on the `check` job; a longer fake search (`FAKE_SF_MS` of about 1,500) widens the margin
for under a second more test time.

### E3 (deploy). The container needs a redeploy

The skip only works once the container image is rebuilt and deployed; until then the Worker's `within` is ignored. The PR body already
says so, so this is only a reminder for whoever merges it.
