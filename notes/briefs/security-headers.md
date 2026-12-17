# Security headers for the app (Opus, xhigh; full lane)

Read `notes/briefs/tonight-common.md` first. Branch `claude/security-headers` from `origin/main`. About two hours.

Today only the admin pages send a Content-Security-Policy and X-Frame-Options (`packages/server/src/admin.ts`, `adminCsp`). The game
itself (every page and asset the Worker serves, `packages/server/src/index.ts`) sends none. Add, for the app's HTML and API responses:
- `Strict-Transport-Security` (max-age one year, includeSubDomains; no `preload` — that's a one-way list Eric must choose);
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off what we
  never use (camera, microphone, geolocation, payment unless Stripe needs it: check);
- framing: `frame-ancestors 'none'` (and `X-Frame-Options: DENY`), unless something legitimately frames the app (check: the `/sizes`
  admin page frames screens; same-origin then, `'self'`);
- a **Content-Security-Policy** for the app that the real game runs under: Stockfish and Maia in Web Workers and WebAssembly
  (`'wasm-unsafe-eval'`), the engine and API sockets, Stripe or Turnstile if wired, fonts, `data:`/`blob:` images, the Vite build's
  inline bits. Find every source by reading the code and by running the e2e suite's smoke set with the header on; no `'unsafe-eval'`.
  Ship it **report-only first is NOT an option** unless you find a source you can't pin down; then say so and why.
One place sets them (a small module, its settings in `packages/core/src/settings.ts` if any are tunable), applied to every response
the Worker builds, without double-setting on the admin pages. Unit tests on the headers; run locally the e2e specs that exercise the
engines, the shop and sign-in under the new policy (list which). `docs/areas/ops.md` gets a "Security headers" paragraph.
