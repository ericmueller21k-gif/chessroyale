# Practice players: a roster on the server

Dec 29, 2026. Practice players stay when the game opens (Eric, Dec 29), and the Handbook goes on saying so.

- Their names and seeds are made at random on the server, once, and kept in the database. Names may come from a
  list in the database; without one they are made from ordinary words. The repo's list is gone.
- The accounts made before are retired when the program next starts, and new ones take their places. Closing an account already
  works everywhere and keeps its games and records; changing an id would touch every table that stores one.
- `RESIDENTS.roster` numbers the roster: raised, the next start makes another and retires the accounts of the one before.
- The daily erase takes closed practice accounts after every person's.
- The host's checks start before anyone signs in, and go on without a roster.
- Each has its own pace, a little different each game, and an account id like anyone's.
- A search's wait before one may join is 60 to 70 seconds, drawn once for each search.
- Profiles give the month an account was made.
