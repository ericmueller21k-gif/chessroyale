# The attack surface as a whole: a security review (work in progress)

Read-only audit of `packages/server/src`, `wrangler.jsonc` and the app's side of them, at `main` ef6d2da8 (Dec 3). Every proof ran
against a local `npx wrangler dev` or as a unit test; nothing touched the deployed site or a real account.

**Status: in progress.** Findings so far, to be ranked and completed:

- Rooms accept and keep sockets that carry no session and never say hello (lobby, Squads lobby, parties): proven, `probes/ws-idle.mjs`
  (3,000 accepted, none closed) and `probes/ws-idle-many.mjs` (20 seated players: a chat line 7 ms → about 55 ms with 3,000 idle sockets).
- The app's pages and the API send no security headers (no CSP, `frame-ancestors`, `nosniff`, HSTS, `Referrer-Policy`).
- WebSocket upgrades skip the Origin check (`crossOrigin` passes every GET).
- A JSON body of any size is parsed before any check of who sent it (29 `request.json()` in `api.ts`; only `/api/problems` caps):
  `probes/big-body.mjs`, 40 MB to `POST /api/auth/age` with no session grew the local runtime's memory by about 850 MB.
- One address, no cookie: 2,000 accounts in 45 s from `GET /api/me`; 2,000 room codes guessed in 8 s on each of four routes, every one
  waking a Durable Object: `probes/cheap-requests.mjs`. The per-address limit is 10,000 a minute per Worker instance.
- `probes/ws-origin.mjs`: a socket upgrade with `Origin: https://evil.example` and the player's cookie is seated; the same POST is 403.
