# A held seat that lapses goes to the next player in line (December 24, 2026)

The staging run of December 24 showed it: once a lobby's 100 seats were taken or held, the matchmaker opened the next one and never went back. One player whose phone dropped on the way left the other 99 waiting out the minute for bots.

**Now** the matchmaker remembers the lobbies it filled, and once a hold has lapsed (20 s, and a second to spare) it offers the free seat to the next player first. A lobby that has started is forgotten.

**Measured locally** (the real matchmaker and lobbies on a fake clock, no network; 15 players a second, 1% never connecting): the typical wait falls from 55 s to 24 s. With 5% it falls from 57 s to 28 s. With everyone connecting it stays 4 s. At 3 players a second it saves only 1 to 3 s.

**Calls made:** the list is in memory only, so if the matchmaker restarts, those lobbies start at their minute, as before. Parties and Squads are left as they were. The hold stays 20 s: at 10 s the 24 s would be 14 s, but a player on a slow connection could lose their seat.
