# A held seat that lapses goes to the next player in line (December 24, 2026)

Once a lobby's seats were all taken or held, the matchmaker never went back to it, so one player whose phone dropped on the way left the other 99 waiting out the minute for bots.

**Now** it remembers the lobbies it filled and offers a lapsed seat (20 s, and a second to spare) to the next player first. In a local test with 15 players a second and 1% never connecting, the typical wait fell from 55 s to 24 s. If you're too late for your seat, the queue screen stays up while PLAY asks again.

**Calls made:** the list is in memory only. Parties and Squads are unchanged. The hold stays 20 s, because losing your seat while still connecting is worse than a wait.

**Follow-up, not built:** count how long real players take from PLAY to connected, in buckets with nothing about who.
