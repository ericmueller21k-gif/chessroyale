# One table of who may use each server route and message, and its tests

**Lane: full lane, please** (`POST /api/results` writes stored results). It needs a second reader before it merges.

**What changed**
- `packages/server/test/permissions-table.ts`: 212 rows, one per `/api/*` route and admin page: who may use it, what everyone else is
  told, and what its fields may hold. A route the server names without a row fails the test.
- `permissions.test.ts` asks every route as the right person, as others, signed out, from an old admin session and from another site;
  sends the fields values outside their limits (refused, and nothing written); and sends 12 kinds of request twice (they count once).
- `permissions-messages.test.ts`: the same for the messages of the five rooms (the lobby, 1 v 1, Auto Chess, Squads, parties).

**Fixed (each test failed first)**
- `GET /api/scoresheets` answered 404 to everyone: it wasn't on the account API's list. The end page's "Item scoresheets" read it, so
  it never showed what a game added.
- `POST /api/results` took any number as the place and the players (0, -1, 1e300, 5th of 2), and a number too big for one gave a 500.
  Now: whole numbers, 1 to 100 players, a place among them; else 400 "Bad result". What our app sends fits.
- The cut's clock vote kept whatever it was sent. Now only more, same or less.
- A bot plan with no key threw an error in the lobby. Now it's ignored.

**What a player sees:** nothing new for now. Admins (scoresheets are theirs alone while the switch is off) get the end page's
"Item scoresheets" line. No new text.

**Changed checks:** none changed or removed; three test files added.

**Tests:** the 391 new ones, 8 neighboring server files (233) and the typecheck pass here. The e2e suite hasn't been run; this PR
touches `api.ts`, so CI runs all of it.

**Docs:** two lines in `docs/areas/accounts.md`; `docs/decisions/2026-12-24-permissions-table.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv5jH3AxDXkqDrSNi5
