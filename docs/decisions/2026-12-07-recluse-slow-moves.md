# The Hidden Boss's slow moves in phase 2 (Dec 7, 2026)

Eric, Dec 6 (his iPhone, the Hidden Boss's room fight with three bots, phase 2): his first move on Eric's board took about 20 seconds,
and about 8 moves later it was very slow again. "We don't want this boss to have these kind of bugs"; "while the kid is talking, we
should be loading whatever we need to, so it's not sitting there."

## What the server's logs showed

The fight is lobby SVC99, 21:13 to 21:17Z; the full timeline is in `notes/recluse-slow-moves.md` on this branch.

- The engine server was already warm: it booted at 21:11:03 from the warm-up at his fall, 2 minutes 24 seconds before his first
  search, and nothing else used it.
- All 88 of his searches were first tries, and none came back empty. Median 2.1 s, worst 3.9 s.
- Three clock pauses happened, each under a second.

So the 20 s was not a lost or timed-out try, and not a cold engine.

What the logs do show: no message from Eric's phone reached the lobby for about 30 s after the clocks started. In that time the phone
played none of the bots' moves it was asked for, and Eric's first move arrived about 30 s in. The engine server then answered it in
2.1 s.

## What changed

1. **His strength is capped by a setting**, which also makes his search about a sixth of what it was. Details:
   [2026-12-07-recluse-strength-cap.md](2026-12-07-recluse-strength-cap.md).
2. **A try lost with the lobby's object is retried at once.** A try can be lost when the object restarts, for example on a deploy
   mid-fight. The object now keeps the ids of the searches it's waiting on in memory, and a fresh object with a try of his out
   wakes at once. Before, the retry waited 20 s. This covers phase 2's tries and his phase 1 move that no device answered.
3. **The engine server is woken a second time**, as his phase change starts. The first warm-up, at his fall, stays.
4. **New log lines show where a stall happens:** each search of his names its board, each person's phase 2 move logs when it came
   in their turn, and a board player's connection closing and coming back is logged with how long it was gone.

## Calls made

- The lost-try check needs no new setting. The object's own memory says what it's still waiting for, and the 20 s worst case stays
  as the fallback.
- I didn't change the app. The phone's 30 s silence is the app's to find, and the new log lines will show at the next playtest
  whether it was the connection or the phone itself.
