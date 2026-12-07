# The Hidden Boss's slow moves in phase 2 (Dec 7, 2026)

Eric, Dec 6 (his iPhone, the room fight, phase 2): the boss's first move on his board took about 20 s, and again about 8 moves later.
"We don't want this boss to have these kind of bugs."

**What the logs showed** (lobby SVC99; the timeline is in `notes/recluse-slow-moves.md`): the engine server was warm, and all 88 of his
searches were first tries (median 2.1 s, worst 3.9 s). The 20 s wasn't a lost try or a cold engine. Nothing from Eric's phone reached
the lobby for about 30 s after the clocks started.

**What changed:**
1. His strength is capped by a setting: [2026-12-07-recluse-strength-cap.md](2026-12-07-recluse-strength-cap.md).
2. A try lost with the lobby's object (a deploy mid-fight) is retried at once, not 20 s later. This covers phase 2 and his phase 1 move.
3. The engine server is woken a second time as his phase change starts.
4. New log lines: his searches by board, each person's phase 2 move timing, and a board player's connection gaps.

**Calls made:** the lost-try check needs no setting, since the object's memory says what it's waiting for, and the 20 s retry stays as
the fallback. The app is unchanged: the new log lines will show at the next playtest whether the phone or its connection went quiet.
