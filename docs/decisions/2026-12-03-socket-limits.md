# Each socket's size and rate, and no write for a message that changed nothing (Dec 3, 2026)

The outside review of Dec 3 (`review/fable-online`, issue 4): no room limited how often a socket sent or how big a message was, and every
message from a seat rebuilt the match and stored the whole record (300 junk messages, 300 writes of 43 KB with one person and 99 bots), so
one seated socket, a guest's since Dec 2, could stall a 100-player match. Every room that reads players' messages (the Lobby, Squads'
lobby and party, the 1 v 1 room) now runs each message through `socketAllows` first: at most `SOCKET_LIMITS.maxChars` (128,000; a host's
scores are at most about 12,000 a board) and a token bucket of `burst` 60 at once, then `perSecond` 20. The excess is dropped unread, and
a socket with `closeAfter` 100 drops within `windowMs` 10 s is closed (1008). The app never comes near either: its busiest moment is a
judge answering a few jobs at once. The Lobby skips the store when a message changed nothing, as `DuelGame.change` does (`activeAt`, which
every message moves, is left out of the comparison and goes out with the next real store), and a hello wakes the engine container only once
its seat is taken, past the guest and ban checks. Test: `packages/server/test/socket-limits.test.ts`.
