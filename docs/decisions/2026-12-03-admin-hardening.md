# Admin hardening that needs no Eric (Dec 3, 2026)

The accounts audit, section 3: the admin pages (ban, erase, refund) sat on the game's own year-long cookie with no Content-Security-Policy,
and "back to empty before launch" for the test tokens was a comment. Now: every admin page sends a CSP (`default-src 'none'`, its one style
and one script by a nonce, `form-action 'self'`, `frame-ancestors 'none'`); an admin's session counts on the admin pages and APIs only 12
hours after its sign-in (`ADMIN.sessionHours`; the game's own admin touches keep the ordinary session); and `LAUNCH.launched` turns on a
test that fails while wrangler.jsonc still lets a test token in. The app gets no CSP yet: it runs Stockfish and Maia as WebAssembly in
workers, a service worker, the WebGL town and inline styles, so one wrong source would break a game where no test looks; a follow-up with
its own e2e pass. Keeping Cloudflare Access on `/admin/*` after launch is Eric's to set up: DEPLOY.md, "The admin pages behind Access".
