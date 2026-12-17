# A dropped 1 v 1 socket shows; a move made then waits (Dec 17, 2026)

The ranked playtest's F04: a dropped game socket showed nothing. A move made then looked played, with the clock stopped, while the server still had that player to move. When the socket came back, their clock jumped from 1:23 to 1:13.

- **Now:** the status line says "Reconnecting…" in red, in its own place. Your move is drawn at once, but the turn and your running clock stay the server's until it answers. While reconnecting, or after `DUEL_LINK.pendingShowMs` (0.6 s), its squares take the premove color.
- **Calls:** the move is still sent again on reconnect. Retries wait at most 2 s (8 s elsewhere). Crowd and Squads had no reconnect state to reuse.
