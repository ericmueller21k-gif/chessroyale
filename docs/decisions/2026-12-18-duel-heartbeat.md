# A silent 1 v 1 socket is found and reconnected (Dec 18, 2026)

The follow-up to #1473 (F04): a game socket can stay open with nothing getting through, for example when a phone changes networks. The browser can take minutes to notice. Meanwhile the player saw no "Reconnecting…", the other player's moves never arrived, and their clock ran.

- **Now:** while the game is linked and on screen, the app pings every 5 s, with each move, and at once when the page comes back. A ping with nothing heard back for 10 s drops the socket and reconnects through F04's path (`DUEL_LINK.pingEveryMs`, `deadAfterMs`).
- **The server side:** the game object sets the runtime's auto-response ("ping" → "pong"), so a ping never wakes it, never reaches its message handler and never counts against its socket limits. Watchers ping too, since a frozen watch is the same fault.
- **Cost:** each ping is one small message, billed as a twentieth of a request. With 1,000 players in games at once that is about 860,000 requests a day, or about 13 cents.
- **Calls:** 10 s is about three bad mobile round trips, so a slow link isn't dropped by mistake. A hidden page doesn't ping, because its timers are slowed. Any message heard counts as the answer.
- **Fixed on the way:** a reconnect's spent timer was never cleared, so every return to the page afterward opened a second socket beside the live one.
