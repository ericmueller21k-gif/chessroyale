# One table of who may use each server route

Dec 24, 2026. The director's job 18: a table of every route and match message, and ordinary tests from it.

- `packages/server/test/permissions-table.ts` holds it: who may ask, the answer everyone else gets, and what each field may hold. A new
  route needs a row.
- **A result's numbers:** `POST /api/results` takes whole numbers only: 1 to 100 players (the biggest lobby, `CROWD_LOBBY_SIZE`) and a
  place among them. Else 400 "Bad result". Every result our app sends fits.
- **The cut's clock vote** is kept only when it is more, same or less.
- **`GET /api/scoresheets`** was written but not on the account API's list, so it answered 404. It's on it now.
- Bodies a route has always read kindly (an old app's missing request id, a grant above its most) stay as they are, marked in the table.
