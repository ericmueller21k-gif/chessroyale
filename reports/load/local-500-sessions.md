# Who reads the session (Dec 22, 2026)

Local only (wrangler dev on a 4-core container). 500 signed-in players over 30 s, each staying 25 s: one run on main (636276d0) and one with the
ban gate's read handed to its request. Each `SELECT sessions` was labeled with its route and caller by a patch that isn't committed.

| Who asks | Main | Now |
| --- | ---: | ---: |
| The ban gate (`/api/status`, `/api/events`, `/api/me`: a player's first calls, all at once) | 1,413 | 1,435 |
| The account, in a call whose gate read too (`/api/events`, `/api/me`) | 915 | 0 |
| The account, in a call whose gate answer was kept: `/api/friends`, `/api/quests`, `/api/trades`, `/api/play`, 500 each | 2,000 | 2,000 |
| The same, `/api/events` and `/api/me` | 85 | 63 |
| The account, in the lobby object (the WebSocket) | 500 | 500 |
| `/api/live`'s kept id (`cachedUserId`) | 500 | 500 |
| `/api/trades`, the session's age (a second read in the same call) | 500 | 500 |
| **All** | **5,913** | **4,998** |

- 11.8 a player before, 10.0 now. All D1 reads: 28,932 before, 28,030 now.
- Here one Worker instance answers everyone. Live, a player's calls land on several, each with its own kept answers, so the gate reads more
  often and more calls save a read. How much more isn't measured.
