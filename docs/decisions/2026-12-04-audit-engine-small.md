# The engine container's stale queue, and 1 v 1 timing's clocks (Dec 4, 2026)

The outside audit of Dec 4, findings 3, 7 and 8 (`notes/audit-pass1-triage.md` on `claude/director-notes`).

- **The container's queue (finding 3).** `containerScore` races its fetch against a timer and never aborts it, so the container still
  searched a request its caller had given up on, and every request behind it waited that long too. In a burst that turns a short delay
  into timeouts, and each timeout rests a lobby's server checks for 5 minutes. Now each request carries its caller's wait (`within`), and
  `engine/server.mjs` answers 503 without searching one still queued past it. A request without `within` (an older Worker) is searched
  as before. The audit's other half, a startup race, isn't one: every `setoption` is written to Stockfish before any request is read.
  The container's port can be set by `ENGINE_PORT` (8080 when unset) so the test can run it beside a fake Stockfish.
- **duelClocks (finding 8).** The game's clocks start after Black's first move (`duel/rules.ts` `clocksRun`), but timing's clocks charged
  both first moves and gave their increments, so later clocks read low by up to the first move's time. They now match the rules: the
  first two plies are untimed, and a think is held at 0 before the increment.
- **The eval buffers (finding 7)** stay as they are: auto chess allows at most 8 pawns and 10 pieces a side, inside the buffers' 16 and 32.

Tests: `engine-server.test.ts` (the container run against `test/fixtures/fake-stockfish.mjs`: the queued request past its wait is a 503
with no search), `duel-fairplay.test.ts` (the clocks: the old expectation `[180000, 180000, 181000, 179000, 173000]` → the first moves
untimed, and a clamp case), `fairplay-duel-detection.test.ts` (the rapid timing scenario's slow opening is 11 moves, not 10, so its bank
still falls from 50 s with the first move untimed; its checks are unchanged).

**After the review of #1246** (`notes/review-audit-engine-small.md` on `claude/director-notes`).
- E1: the shared fake (`test/engine-fake.ts`, `ContainerQueue.search`) skips a search whose turn comes at or after its caller's wait, as
  the container does, so it takes none of the queue (LESSONS.md's Dec 3 rule: a limit the container gains is added to the fake first).
  `onQueue` counts a request with a skipped group as out of time, and `engine-queue.test.ts`'s mock container answers it 503 when its
  turn comes. New check there: four 3-group verdicts at once, the fourth skipped, and a fifth asked at 12.5 s answered in about 4 s
  (about 7.75 s, with 15 searches in place of 12, before the fix). The judge sims see the faster queue from their next run.
- E2: the container test's fake search is 1.5 s (was 600 ms), so a busy runner has to delay the second request by over a second to
  break it.
- E3, the container's redeploy, is the director's at merge.
