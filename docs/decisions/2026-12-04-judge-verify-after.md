# The judges' checks verify after once the day's are spent (Dec 4, 2026)

Eric (Dec 4), asked whether to raise the daily audit budget (the outside audit's pass 1, finding 2): "I thought we had a cheaper way of
doing this you found last week?" He meant "verify after" (the boss design's section 15: devices play, the room logs, the residents' host
replays later). The director's call: keep live audits while `ENGINE_SERVER.auditShare` of the day's searches lasts; once they're spent,
an audit no longer fails closed. Design and numbers: `notes/design-judge-verify-after.md` on `claude/director-notes`.

**What changed.** With the day's checks spent, an audit drawn, refused or owed, and an answer used alone, settle on the devices' numbers as
an unaudited job does, and the check goes on a D1 queue (`judge_replays`; `lobby.ts` `verifyAfter`, `judge-replays.ts`). Nobody is marked
unaudited, benched or unvouched for the spent day. The residents' host replays each check (`scripts/residents/replay.ts`), and the
Worker judges the replay with the lobby's own code. Agreed numbers 50 points (`JUDGES.soloBlame`) or more off on any move put a strike on
each judge's account by `recordJudgeStrikes`, and nothing else. A lone answer's replay strikes its own account only, as the live lone check
does. Rests, the container's 400 and disputes with no verdict fail closed as before, and so does everything when there's no queue (no D1).

**My calls:**

- **The host runs the engine server's own program and file:** `engine/server.mjs` on the native Stockfish 17.1 release `engine/Dockerfile`
  names, fetched on the first job and checked by SHA-256 (a test holds the two URLs the same), at `nice` 10. Measured on 300 recorded jobs:
  identical numbers to a separate engine server process taking them in another order (`reports/judge-replay-parity.md`). The host's own
  WebAssembly full-network build differs from native 17.1 by up to 36 points on a job and is about 3 times slower, so it can't stand in for
  the 50-point line. Fetching the file at run time keeps the image as Node and git: no image push, nothing for Eric.
- **The host only searches; the Worker judges.** The queue keeps the job, the board that scored it and the live request's moves and nodes;
  `GET` hands the host the same groups `serverJudgeAt` would send, and `POST` merges, judges and strikes. A replay means exactly what the
  live audit would have.
- **A check waits at most 24 hours** (`JUDGE_REPLAY.keepHours`), then it's dropped unreplayed and strikes no one, and a late answer for it
  is refused. That covers an evening's backlog with room to spare and keeps a host that's off from growing the table past a day's checks
  (about 3.3 KB each).
- **Owed audits move to the queue when the checks run out** (`spend`), and their judges are no longer counted unchecked, so a pair that
  waited out a rest judges again. One still out when the checks ran out goes on the queue with its answer, or at the match's end.
- **No account, no queue.** A judge with no account can't be struck, so its check isn't queued.
- **No privacy change.** A check holds a position, the judges' numbers and their account ids for at most a day, inside "each online match's
  moves and how they compare with strong play" kept for fair play.

**What it costs.** About 8,800 replays a day at 1,000 daily players and 4,700 to 13,000 at 10,000 (estimates), 3.2 s each: about $18 and
$10 to $27 a month of CPU on the host, which costs the same as live audits' CPU. What it saves is the round's wait and the engine
container's evening peak, which live audits alone would push past one instance near 10,000 daily players. The host has the room today;
the 1 v 1 deep check and the boss checks fill it as players grow, and that decision (standard-3 or a second instance) comes with them.

**What a cheater gets on a spent day:** a ring's agreed lie scores that round, where a live audit would have replaced it, and every one 50
points or more off reaches both accounts' records within hours. Draining the day's checks on purpose no longer costs honest players their
pay.

**Found while measuring (for the director, not changed here):** against native 17.1 an honest phone's numbers were 50.3 points off on 1 of
300 jobs, over the line. `reports/judge-determinism.md`'s worst honest 47.5 was measured against the WebAssembly full network as
a stand-in, never native 17.1. Live audits strike honest pairs at that rate today (about 1 in 300), and replays inherit it.

Tests: `judges-audit.test.ts` ("verify after"), `judge-replays.test.ts`, `lobby-do-judges.test.ts`. Changed: `lobby-do-judges.test.ts`'s
spent-day test now expects the audit queued and nobody marked (was: both judges unaudited).
