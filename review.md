# The attack surface as a whole: a security review (work in progress)

Read-only audit of `packages/server/src`, `wrangler.jsonc` and the app's side of them, at `main` ef6d2da8 (Dec 3). Every proof ran
against a local `npx wrangler dev` or as a unit test; nothing touched the deployed site or a real account.

**Status: in progress.** Findings so far, to be ranked and completed:

- Rooms accept and keep sockets that carry no session and never say hello (lobby, Squads lobby, parties): proven, `probes/ws-idle.mjs`
  (3,000 accepted, none closed) and `probes/ws-idle-many.mjs` (20 seated players: a chat line 7 ms → about 55 ms with 3,000 idle sockets).
- The app's pages and the API send no security headers (no CSP, `frame-ancestors`, `nosniff`, HSTS, `Referrer-Policy`).
- WebSocket upgrades skip the Origin check (`crossOrigin` passes every GET).
