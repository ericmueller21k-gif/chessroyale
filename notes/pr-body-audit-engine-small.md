## The engine container skips searches nobody waits for; 1 v 1 timing's clocks

**Lane: full** (fair play's timing signal). **Label: `full-e2e`.** Branch `claude/audit-engine-small`, from main at `ec334540`. The
outside audit of Dec 4, findings 3, 7 and 8; the triage is `notes/audit-pass1-triage.md` on `claude/director-notes`.

- **The container's queue (finding 3):** a caller that timed out never aborted its fetch, so the container still searched it and held up
  every request behind it. Each request now carries its caller's wait (`within`), and `engine/server.mjs` answers 503 without searching
  one still queued past it. An older Worker sends no `within` and is searched as before. The container's port can be set by
  `ENGINE_PORT` (8080 unset) for the test. The audit's startup race isn't one (the triage says why). **The container needs a redeploy**
  for its half.
- **`duelClocks` (finding 8):** the game's clocks start after Black's first move, but timing charged both first moves and their
  increments. Now the first two plies are untimed and a think is held at 0 before the increment, as `duel/rules.ts` does.
- **The eval buffers (finding 7):** unchanged, not reachable (8 pawns and 10 pieces a side at most).
- Docs: `docs/decisions/2026-12-04-audit-engine-small.md`; engine and fairplay pages.

**What players see:** nothing.

**Checks changed (old → new):** `anticheat/test/duel-fairplay.test.ts` "the mover's bank before each ply": `[180000, 180000, 181000,
179000, 173000]` for thinks `[1000, 3000, 10000, 4000, 5000]` → thinks `[20000, 25000, 10000, 4000, 5000]` give `[180000, 180000,
180000, 180000, 172000]`, plus a clamp case. `server/test/fairplay-duel-detection.test.ts` (rapid timing): White's 60 s opening is 11
moves instead of 10, so the bank still falls from 50 s with the first move untimed; its checks are unchanged. New: `engine-server.test.ts`
runs the container against `test/fixtures/fake-stockfish.mjs` (main searches the expired request).

**After the review** (`notes/review-audit-engine-small.md`; commit `23d5a69f`):
- **E1, fixed:** the shared fake (`packages/server/test/engine-fake.ts`) now holds the container's new rule (LESSONS.md, Dec 3: the fake
  follows the real thing). `ContainerQueue.search(at, nodes, within)` skips a search whose turn comes at or after `at + within` (held to
  the container's 120 s), taking no time, and answers null; `onQueue` sends the judges' `ENGINE_SERVER.requestMs` and counts a request
  with a skipped group as out of time. `engine-queue.test.ts`'s mock container reads the request's `within` and answers a skipped one 503
  when its turn comes. Every judges test and sim that serves on a clock (`judges*.test.ts`, `judges-ring.ts`, `judge-marks.ts`) sees the
  skip from now on; no sim was run again for this.
- **E2, fixed:** the container test's fake search is 1.5 s (was 600 ms), so the second request has to be held up over a second on a busy
  runner to break it. The test takes about 3 s.
- **E3:** the container's redeploy is the director's at merge.

**Checks changed after the review (old → new):** `engine-server.test.ts`, the container's queue: `FAKE_SF_MS` `"600"` → `"1500"`; its
checks are unchanged. New: `engine-queue.test.ts` "the review of #1246, E1" (four 3-group verdicts at once, the fourth skipped, 12
searches; a fifth asked at 12.5 s is answered in about 4.05 s). With the fake as it was, it fails on 15 searches (and would take about
7.75 s). T1, T2 and the split test are unchanged and pass as before.

**Run here:** typecheck; server and anticheat unit tests (145 files, 2,546 tests). Head 23d5a69f.
