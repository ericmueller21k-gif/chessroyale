# A malformed cookie is no cookie (Dec 3, 2026)

The accounts audit's issue 5: `readCookie` (`api.ts`) ran `decodeURIComponent` unguarded before every route, so a hand-made cookie such
as `hc_session=%E0%A4%A` was a 500 on every route, each logged as a server error on `/admin/ops`. Now a value that can't be decoded reads
as no cookie (as `ban-gate.ts` already did): the request goes on as one without it. Tests: `server/test/accounts-audit.test.ts`.
