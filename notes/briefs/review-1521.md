# Independent review: #1521, the judging timer spin fix (claude/fairplay-judge-spin, ae87f6ec over main f95738c6)

You are a fresh, read-only reviewer for HunChess (repo ericmueller21k-gif/chessroyale). Full lane (fair play, server judging), Opus,
xhigh. Change and push nothing. Read CLAUDE.md, docs/areas/engine.md (the grace) and docs/areas/fairplay.md.

The change: in `settleTask` (packages/server/src/lobby.ts), `if (!lone || !trusted) t.waitUntil = undefined;` (was `if (!lone)`), and
the now-redundant `&& trusted` dropped from the branch that sets the grace. Before: a lone answer's judge struck during its grace left
a past `waitUntil` that `armJudgeTimer` re-armed forever (the alarm spun at one instant until the partner's window ended). The ring
harness's `advance` now throws after 100 alarms at one instant. New test in judges-audit.test.ts, "the judging timer (Dec 18, …)".
Decision note docs/decisions/2026-12-18-judge-timer-spin.md; a line in engine.md.

Look for:
1. Is it the cause fix? After the clear, is the job always timed by something real (the partner's window), and does it settle right
   (both answers → accept/dispute; the partner gone → judgeTick drops it and the struck judge's answer goes to the lone check)? Could a
   struck judge's lone answer now be scored where before it couldn't, or the reverse (a fairness change)?
2. Any other way the timer can be re-armed at a past time while scoring (a pending judge's window, an engine request, awaitDeep, …)?
3. Dropping `&& trusted` from the grace branch: identical behavior in every case? Show the truth table.
4. The harness's new 100-alarms throw: could it make an existing test fail or hide something?
5. It must also merge with `claude/fairplay-judge-topup` (stacked on #1508, which has `mayReturn` and the old `if (!lone)` line): any
   interaction between the two changes (B1's "time an untimed open job at now" plus this clear)?
Run: typecheck; `npx vitest run` on the server's judges-audit, judges, lobby, lobby-do-judges, judge-replays. Revert the fix once by hand
to see the test fail. No sims, no e2e. About 45 minutes. Never print env vars, inspect /proc or auth files.

Report with send_message (session_id "@parent"): BLOCKER / SHOULD-FIX / NIT (file:line, a concrete scenario each), what you checked and
found OK, test results. Then stop.
