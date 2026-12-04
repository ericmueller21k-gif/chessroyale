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

**Run here:** typecheck; server and anticheat unit tests (145 files, 2,545 tests). Head 9a618118.
