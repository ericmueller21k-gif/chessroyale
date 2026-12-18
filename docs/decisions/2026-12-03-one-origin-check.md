# One Origin check for every change, and no GET that writes (Dec 3, 2026)

The accounts audit, section 3: 9 of `api.ts`'s writing routes and each admin file carried a hand copy of an Origin check; the other 30
leaned on SameSite=Lax alone. Now `index.ts` `handle()` refuses every request that isn't a GET or HEAD, to `/api/*` and the admin pages,
whose Origin is there and isn't the site's own (another site, `www` for the apex, `"null"`), before any route runs; the copies are gone.
The call: a request with **no** Origin goes on to its route. Every browser sends Origin with a request that isn't a GET, so one without it
is a script's (the residents program, the e2e's own requests, Access's service tokens), which carries no player's cookie unasked;
refusing it would only break our scripts, and any script can set the header anyway. The two GETs that wrote are POSTs: the app's load
settles a solo game left with `POST /api/me?settle=1` (a GET with it is a plain read), and `/api/engine/ping` is POST-only.
Tests: `server/test/accounts-audit.test.ts` (every route that had a copy, and others, through the Worker).
