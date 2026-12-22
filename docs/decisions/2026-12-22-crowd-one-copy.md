# A vote stored once, a message written once (Dec 22, 2026)

The Dec 22 hunt found the server overworked in a lobby full of real people. How it works now: [crowd.md](../areas/crowd.md).

- **A vote** stored a copy of the whole vote for each of 100 people. Now they share one message, stored once. The versions before and after read each other's store, so a match survives a deploy.
- **A message to everyone** was written out 100 times, each time searching every socket. Now it's written once, and the sockets are listed once an event.
- **Only the last message's text is kept:** a broadcast sends one message to person after person. It's written again once the clock moves, so nobody gets an old time.
- **`attach` is the one way to change a socket's player.** It clears the list.
- **Who's still connected** is read from the sockets, never the list: a closed tab in an old list would keep a seat taken.
- **Pre-game votes** close 1 s after the last vote, the bots' included, so the last pawn finishes its walk (0.7 s). With many bots nothing changes: theirs run nearly to the end.
