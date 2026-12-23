# Load, part 2: an arrival asks the database for less, and an overload keeps a search going

**For players**
- If the servers are overloaded, a 1 v 1 or Auto chess search keeps going and asks again by itself. Before, it ended with "Servers are busy. Try again in a moment." Nothing else looks or reads differently.

**What one arrival costs** (database statements in the real app against a local server, `reports/load/arrival-2026-12-23.md`)

| | Before | Now |
| --- | ---: | ---: |
| New account, first home | 52 | 46 |
| Home again | 36 | 30 |
| Home, PLAY 50 v 50, lobby | 58 | 50 |
| Back to a 50 v 50 / 1 v 1 (reload) | 48 / 32 | 40 / 27 |
| `POST /api/1v1/play` alone | 25 | 11 |

- 1 v 1 PLAY reads what you wear, not the whole locker, and your account once. The friends list and the tower's state are 4 statements each (were 7), a joining socket 4 (was 6), the live line's first ask 1 (was 2).
- No table, column or stored value changes.

**Screens that could show older data:** none. The live line's one-minute memory of a session is now also filled by the ban gate's read, for the same minute.

**The staging run is ready:** `scripts/load/staging.sh check` says its cost (1,000 players: about 2 cents) and starts nothing; `check --yes` runs it and deletes staging however it ends. Tried with stand-in tools only. It needs Eric's yes.

**Checks changed**
- `arrival.test.ts`: at most → exactly each number. friends 7 → 4, live 2 → 1; added: the tower, a lobby looked at, the dungeon's door, 50 v 50, Squads, 1 v 1 and Auto chess PLAY, work done after the answer, friends and tower in 2 trips, "busy" for 1 v 1 and Auto chess.
- `looks-from-locker.test.ts`: added, a lobby's hello in one trip of 4. `duel.test.ts` (app): added, a search goes on through "busy".
- Added after the review: signed out is refused at once, also while the sign-out is still being saved (five places); a refused 1 v 1 ask leaves the test ladder's switch and rank alone.
- `lobby-do-stale-core.test.ts`: its stand-in database now counts a held batch as waiting, and can run one (a joining player's reads are one batch now). Every expectation is as it was.
- No check removed; no guard test of Eric's rules edited.

**Results:** typecheck passes; the 19 test files `impact.mjs` names pass (412 tests). Seven seeded accounts got the same answers from main and this branch on home, the shop and every PLAY. 100 simulated players all reached a lobby on a local server. Not measured: how many arrivals staging takes now.

**Lane:** full (accounts, the ban gate). It needs the `full-e2e` label and an independent review. Look hardest at `ban-gate.ts` `keepToken`, `duelRoute`'s order of refusals, and `ranked.ts` `wornBy`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuix7qdEpYKVnDp31v
