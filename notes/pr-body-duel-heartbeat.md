**What changed:** the 1 v 1 game object answers "ping" with "pong" through the runtime's auto-response, so a ping doesn't wake the object and counts against no socket limit. The app pings every 5 s while the game is linked and on screen, with each move, and when the page comes back. If a ping gets nothing back for 10 s, the app drops the socket and reconnects the way F04 does. Also fixed: after a reconnect, every return to the tab opened a second socket (`retryTimer` was never cleared).

**Player-visible:** a link that goes silent (for example, a phone changing networks) now shows "Reconnecting…" within 15 s and comes back with the opponent's moves. Before, it sat frozen while the clock ran. Nothing new on screen.

**Cost:** about 13 cents a day at 1,000 players in games (in the decision note).

**Lane:** targeted (duel.ts logic plus the game object). The protocol change is two optional constants (`DUEL_PING`/`DUEL_PONG`), and `DUEL_PROTOCOL` is unchanged.

**Tests:** typecheck green. duel, duel-do, residents and socket-limits unit tests pass, 78/78, and the new unit test fails with the timer removed. e2e ranked-1v1 "a dropped socket (F04)…" passes locally on phone against wrangler dev, so the real runtime answers the pong.

**Changed checks (old → new):**
- e2e ranked-1v1.spec.ts "a dropped socket (F04)…" → "…; a silent one too". The test now forwards socket messages itself, so a socket can go silent. It adds a pong check and a silent cut: "Reconnecting…" within pingEveryMs + deadAfterMs + 5 s, then back with Black's move and the board unmoved.
- New: duel.test.ts "a silent socket…"; duel-do.test.ts "answers the app's heartbeat" (the fake ctx gains `setWebSocketAutoResponse`).
- Nothing removed. Guard tests are untouched: the spec's one guard, "two players…" (eric.md:136), isn't changed.

Decision: docs/decisions/2026-12-18-duel-heartbeat.md. Area page: docs/areas/ranked.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
