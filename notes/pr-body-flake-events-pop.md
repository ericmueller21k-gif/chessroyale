# Flake fix: events.spec.ts:177, the Weekly Cup pop-up (main red, Dec 5)

Lane: targeted. It changes the e2e server's test-only route; players' code paths are unchanged.

## The cause
The server keeps the Weekly Cup list for up to 20 s in each Worker instance (`PAGE_KEEP.idle`, `listKept` in `events-api.ts`). The test
makes this week's rows with `POST /api/e2e/sql` after a home visit has already read the list: its own first visit, or any other test's
home visit on the shared server. For up to 20 s after that, `/api/events` served the kept list with no event and the refusal "Sign-up opens
when last week's event ends.", so `popDue` stayed null and the pop-up never opened. On the retry, the first attempt's rows were already
there, so it passed. The trace showed it: the failing run's `/api/events` answered `events: []` even though the insert had returned 200.
Locally, on a fresh server, it failed 4 of 4 times (4 of 20 in a `--repeat-each 20` run, all four being the first tests on the cold server).

It isn't an app bug a player can hit. The cron makes each week's rows a week before sign-up opens, and the 20-second copy is by design.

## The fix
`POST /api/e2e/sql` (the e2e's local server only) now drops every kept event copy (`forgetKept()`: the list, the pages, the live window's
board, Past winners). A test's write therefore shows on the next read. The fix sits where the write goes around the server. The spec
itself is unchanged: no retry, no extra wait, no looser check.

## Checks
- `e2e/events.spec.ts:177` (phone), `--repeat-each 24 --retries 0` on a fresh server: 24 passed (before the fix: 4 of 4 failed on a fresh server).
- `e2e/events.spec.ts` whole (phone): 4 passed. `packages/server` events and e2e-sql unit tests: 50 passed. Typecheck clean.
- Changed or removed test checks: none.

## Files
- `packages/server/src/events-api.ts`: `forgetKept()`.
- `packages/server/src/index.ts`: the e2e SQL route calls it after a write.
- `docs/areas/events.md` (Tests), `docs/decisions/2026-12-05-e2e-sql-drops-event-keeps.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtFNR8oeFPDHLb29EA

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
