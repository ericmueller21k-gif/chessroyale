# Answers to Neon on #1453 (Fable helper, Dec 17, commit ae585ded2)


    - High 1, silent hand-off leaves hostId stale: **Fixed** (ae585ded2, packages/server/src/lobby.ts `setHost`). Real: verified by test before the fix. Every change of host now sends the lobby message; tests in packages/server/test/device-trust.test.ts:284 and boss-powers-lobby.test.ts:1298.
    - High 2, a host that never answers scoreRequest: **Fixed, partly real** (ae585ded2, lobby.ts `scoreTimeout`, `hostOut`; settings.ts `JUDGES.hostAsks`). Not real as stated: with any other device able to score, a silent host lost hosting after one 15 s window and didn't get it back, and no round went flat. Real underneath: nothing remembered the miss, so two silent devices traded the request forever (the round never ended) and a silent person beside a resident was asked first every round. Now a miss is kept until the device answers, one request is asked 3 times at most, and a miss is never a fair-play note. Tests: device-trust.test.ts:293.
    - Medium, hostBoardOk on boss-power turns: **Follow-up: not real** as read, not built. `hostBoardOk` (lobby.ts:795-807) checks only bestMove, bestExpected, expectedAfter, botPicks and botPowerUps; `swapped`, `replies` and `mates` can't fail a board. The app filters by `job.allowed`/`job.barred` for the best move and the bots (app net.ts:1415-1429), and offers pass `jobAllows` (packages/chess/src/judge.ts:179-183). `recheckCloseCalls` output wasn't traced line by line.
    - Medium, app version in the fault note: **Follow-up: real gap, small**, not built. The lobby keeps no app version per seat, so it needs a new hello field.
    - Medium, writeResult reads the global `JUDGES.hostFaultRounds`: **Follow-up: not real** as a bug. Production never passes `io.judges` (lobby-do.ts builds no judges override; tests only), so both read the same number.
    - Medium, faults flushed if the host resigns or disconnects: **Follow-up: not real** as read. A leaver's result is queued and written by the same `writeResult(how, rec, p)` with the live record (lobby-do.ts:272, 355), and `leaveMatch` doesn't clear `hostFaults`. No test added for it.

## Follow-ups I found (not Neon's, not built)

    1. `bossTimeout` (lobby.ts:3154) has the same hand-back: two devices that never answer a boss move trade it forever (`pickHost` skips only the current host). bosses.md:244 already names it for the Hidden Boss; ordinary bosses still have it. This is what my first cut tripped over.
    2. A round scored flat by timeout doesn't mark the match unvouched (`scoreTimeout` → `applyScores`, no `unvouch`): a lone silent device gets every round flat and the match still pays as checked. One line would fix it, but it touches rewards, so it's yours or Eric's to call.
    3. When the host disconnects mid-request, the new host gets only the rest of the old window (`disconnect` → `resendHostWork`, no timer reset), so it can be noted as a miss unfairly. Harmless now (no penalty, forgiven on its next answer).
</cross-session-message>

0 notifications remain queued.
