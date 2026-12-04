## The judges' audits verify after once the day's checks are spent

Eric, Dec 4, on raising the daily audit budget (the outside audit's pass 1, finding 2): "I thought we had a cheaper way of doing this you
found last week?" The director's call (brief `notes/briefs/judge-audits-verify-after.md`): keep live audits while the day's checks last;
once they're spent, verify after on the residents' host. Design: `notes/design-judge-verify-after.md`. Decision:
`docs/decisions/2026-12-04-judge-verify-after.md`. **Full lane** (fair play, stored data): add `full-e2e` (a new table makes the run
everything anyway).

**What changes.**
- **The lobby** (`lobby.ts` `verifyAfter`, `spend`): with the day's checks spent, an audit drawn, refused or owed, and an answer used
  alone, no longer fail closed. The job scores on the devices' numbers, and the check goes to `LobbyIO.replay`. Nobody is marked
  unaudited, benched or unvouched for a spent day. Owed audits move to the queue when the checks run out, their judges unchecked no more.
  Rests, the container's 400 and disputes with no verdict fail closed as before; so does everything with no queue (no D1).
- **The queue** (`judge-replays.ts`, table `judge_replays`, about 3.3 KB a row): `GET /api/admin/residents/replay` hands the host the
  live check's own searches (`judgeGroups`, `groupNodes`); `POST` merges, judges with the lobby's code (`verdictBoard`, `distanceFrom`) and
  strikes each judge's account by `recordJudgeStrikes` at `soloBlame` (50) or more off (an audit: both; a lone answer: its own). Deleted
  at its verdict; past `JUDGE_REPLAY.keepHours` (24) deleted unreplayed by the 15-minute schedule, striking no one, and a late answer is
  refused. An account deleted since the match isn't struck. Counters `judges.replay*`; `GET /api/admin/residents` gains `replays`.
- **The host** (`scripts/residents/replay.ts`): on its first job it fetches the release file `engine/Dockerfile` names (80 MB, SHA-256
  checked) and runs `engine/server.mjs` on it at `nice` 10, so its numbers are the engine server's. No image change, nothing for Eric. The
  heartbeat gains `replayed`.
- **Settings:** `JUDGE_REPLAY` (keepHours 24, listMax 10, retryMinutes 10). `ENGINE_SERVER.auditShare`'s, `JUDGES.auditShare`'s and
  `uncheckedJobs`' comments say the spent day now replays. DEPLOY.md and ops.md note the host's fetch and CPU; engine.md and
  fairplay.md say how it works.
- **e2e/areas.json:** `judge-replays.ts` joins "the engine's brains"; the schema file makes the run the whole suite.

**Measured** (`packages/sim/scripts/judge-replay-parity.ts`, `reports/judge-replay-parity.md`): the host's copy of the engine server
against the engine server, separate processes, shuffled, a search before each: **300 of 300 jobs identical**. The host's own WebAssembly
build differs from native 17.1 by up to 36 points a job and is 3 times slower, so it isn't used.

**For the director (not changed here):** against native 17.1 an honest phone's numbers came out **50.3 points** off on 1 of 300 jobs, over
`soloBlame`; the 47.5 "worst honest" was measured against a WebAssembly stand-in. Live audits strike honest pairs at that rate today, and
the replays inherit it. Design section 4 has the options (raise the line, or keep it).

**Player-visible changes:** none on screen. On a spent day, players whose jobs couldn't be checked live are no longer paid as a solo game
or left unranked ("Our server couldn't check your part of this match, …" now shows only for rests and failures).

**Checks changed (old → new).**
- `packages/server/test/lobby-do-judges.test.ts`, "the engine server set up but never woken: …the day's checks spent is a refusal…":
  both judges unaudited with "the day's checks … are spent" → nobody unaudited, the audit queued in D1 with both accounts, the match's
  id and 2M nodes; its name says "…and the audit is replayed after the fact".
- `packages/server/test/judges-ring.ts` (the harness): an optional `replay` capture (`replays`); every existing test runs without it, so
  their spent-day checks (fail closed with no queue) are unchanged.
- `packages/server/test/account-data.test.ts` (the pinned columns): + `judge_replays`; it's fair play's store's
  (`account-data.ts`): Delete account takes the account out of a waiting check and keeps the other judge's; nothing in the download.
- `packages/server/test/accounts-audit.test.ts` (every admin route): + `GET /api/admin/residents/replay`.

**Checks added.** `judges-audit.test.ts` "verify after": an audit past the budget queued and the job settled, the pair's later audits
queued, nobody marked; owed audits moved to the queue when the checks run out, the pair judging again; a lone answer queued against its
own account. `judge-replays.test.ts`: a replay alike strikes no one and one 50+ off strikes each account once; a lone answer's strikes
its own; wrong answers refused and the check waiting; a host that's behind strikes no one (not listed, late answer refused, purged);
retry after `retryMinutes`; a deleted account not struck; Delete account taking the account out of a waiting check; the residents' loop (searches in order, posts; an engine failure posts
nothing); its Stockfish the Dockerfile's.

**Run locally.** Typecheck (all packages, e2e). Unit: server and core (2,986 pass), the new and changed judges tests among them. The real loop end to
end (fetch, SHA-256, unpack, `nice`d engine server, two searches, post). e2e: none run locally (no screen changed); CI runs everything.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
