# A held seat that lapses goes to the next player in line (December 24, 2026)

The staging run showed it: once a lobby's 100 seats were taken or held, the matchmaker opened the next one and never went back. One player whose phone dropped on the way left the other 99 waiting out the minute for bots.

**Now** the matchmaker remembers the lobbies it filled, and once a hold has lapsed (20 s, and a second to spare) offers the free seat to the next player first. It forgets a lobby that has started. **Too late for your seat:** PLAY already asked again by itself, twice at most, but "This lobby is full." showed meanwhile. The queue screen stays up now, and the message shows only once it gives up.

**Measured locally** (the real matchmaker and lobbies on a fake clock; 15 players a second, 1% never connecting): the typical wait falls from 55 s to 24 s. With everyone connecting it stays 4 s. At 3 a second it saves only 1 to 3 s.

**Calls made:** the list is in memory only, so after a restart those lobbies start at their minute, as before. Parties and Squads are unchanged. The hold stays 20 s: 10 s would make the 24 s about 14, but losing your seat while still connecting is worse than a wait.

**Follow-up, not built:** count how long real players take from PLAY to connected, in buckets with nothing about who, to decide on 10 s.
