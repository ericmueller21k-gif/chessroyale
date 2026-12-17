# Security headers for the whole site (Dec 17, 2026)

Eric picked it for launch night: every page, file and API answer carries HSTS, nosniff, a referrer rule, a permissions rule, framing
rules and a Content-Security-Policy, enforced from the start. Calls made here (details: `docs/areas/ops.md`, "Security headers"):
- **One module, two ways out.** The app's files never reach the Worker, so the build writes `dist/_headers` from
  `packages/server/src/security-headers.ts`; the Worker's own answers go through `secured` in the same module.
- **Inline scripts by hash, written at build time**, so the policy always matches its page. No `'unsafe-eval'`; `'wasm-unsafe-eval'`
  for the engines.
- **Inline styles allowed.** The app adds style elements (board colors, the flags font) and style attributes; a style can't run code.
- **Framing: the site itself only** (the admins' `/sizes` frames screens); the API and admin pages: never.
- **wss://hunchess.com named beside 'self'**: Safari hasn't always counted its own host's sockets as 'self' (WebKit bug 201591).
- **No HSTS preload**: one-way, Eric's to choose.
- **Refusals are reported** (`csp` in /admin/ops), and every e2e test fails on one.
- **Known cost:** Safari 15 (iOS 15: iPhone 6s, 7, first SE) can't run WebAssembly without `'unsafe-eval'`, so the device engines stop there.
  The app already needs Safari 15.4; this makes the engines need Safari 16. Eric's call if he wants those phones kept.

## Neon round 1

The one app page the Worker hands on (`/admin/<unknown>`) gets the app's policy from the Worker itself (`appFile`), never the API's.
