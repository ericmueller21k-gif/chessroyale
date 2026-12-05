# Judges' replays: alerts, the 60-point line, V4 and V5

Light lane (alerts, a number, docs), from the review of #1249 (`notes/review-judge-verify-after.md`: V1, V4, V5, V6 and "The 50-point line").
Branch `claude/judge-replay-alerts`.

## What changed

- **V1, alerts** (`alerts.ts`, `judge-replays.ts`; `JUDGE_REPLAY.alertHours: 12`):
  - a **PAGE** when the oldest waiting check has waited 12 hours ("recovered", no ping, once it's under);
  - a **PAGE** when checks expire unreplayed, at most once an hour while they keep expiring, counting every drop since the last page;
  - the morning digest's line: "**Judges' replays:** N waiting, the oldest X h, M dropped unreplayed in 24 h."
  - Drops are noted in D1 `meta` ("judge_replays_dropped", two days kept) by `purgeReplays` and by a late answer's expiry, since the ops
    counters reset with the instance. No schema change.
- **`JUDGES.soloBlame` 50 -> 60** (settings.ts): one honest phone in 300 came out 50.3 off native 17.1. To measure on 2,000+ jobs once
  there's traffic. `judge-replay-parity.ts`'s report now reads the line from settings.
- **V4:** `verifyAfter` returns false (fails closed as before) when no judge has an account, and counts `replayQueued` only when it queues.
- **V5:** an admin's `GET /api/admin/residents/replay` marks nothing taken (`replayList(…, take)`).
- **V6:** `keepHours`'s comment says 3.3 KB a check.
- Docs: ops.md (`PAUSE_RESIDENTS` pauses the replays too, so checks expire after a day; the alerts; when to move the host to
  standard-3), fairplay.md, engine.md; decisions `2026-12-05-judge-replay-alerts.md`, `2026-12-05-solo-blame-60.md`.

## Player-visible changes

None. A strike from an audit, lone check or spot check now needs 60 points off instead of 50.

## Tests

- `npm run typecheck`: clean.
- `npx vitest run packages/server packages/core`: 179 files, 2,998 tests, all pass.
- New: `alerts.test.ts` "the judges' replays" (the late page and its recovery, the drop page held within the hour, the digest's line);
  `judge-replays.test.ts` (drops noted; an admin's list takes nothing).
- e2e: settings.ts changes `JUDGES` and lobby.ts changes, so `ci-select` runs every spec (a shared foundation). No e2e run locally.

## Checks changed or removed

None changed or removed; checks added only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu7dMNgJTtvF4WX592
