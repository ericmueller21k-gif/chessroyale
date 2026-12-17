PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1451 (draft, not merged; full-e2e). Repo is public.

**Director's notes for the reviewer:** (1) Before merge, someone with dashboard access checks whether the hunchess.com zone has Bot Fight Mode JavaScript detections or Web Analytics auto-injection on: the policy would refuse their injected scripts. (2) The Safari 15 / iOS 15 cost (device engines need Safari 16 unless we allow unsafe-eval) is an open question for Eric.

# Security headers

Eric asked for security headers on the whole site for launch. Before this PR, only the admin pages
(`packages/server/src/admin.ts`, `adminCsp`) sent a Content-Security-Policy and `X-Frame-Options`. The game itself (every page, script, engine file and API answer) sent no
security headers at all. This PR adds, everywhere:
- `Strict-Transport-Security` (one year, includeSubDomains, no preload);
- `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`;
- a `Permissions-Policy` that turns off powers the game never uses;
- framing rules;
- an **enforced** Content-Security-Policy (not report-only) that the real game runs under: Stockfish and Maia in Web Workers with
  WebAssembly, the sockets, Turnstile, the page's own inline scripts.

All of it is defined in one module. A refused load on a player's device is reported to /admin/ops, and every e2e test fails on one.

## Where

Branch `claude/security-headers`, based on `origin/main` at `ae7df42e6bfc` (Merge pull request #1445).

| File | Why |
| --- | --- |
| `packages/server/src/security-headers.ts` (new) | The one place: `BASE_HEADERS`, `appCsp`, `API_CSP`, `appHeaders`, `headersFile` (the text of `_headers`), `inlineScripts` (finds a page's inline scripts to hash), `secured` (puts the headers on a Worker response). It has no Node or Workers-only names, because the Vite build imports it too. |
| `packages/core/src/settings.ts` | `SECURITY_HEADERS`: the HSTS max-age and the production socket hosts. |
| `packages/app/vite.config.ts` | New `securityHeaders()` plugin. At `writeBundle` it hashes each inline `<script>` of the built HTML (sha256, base64) and writes `dist/_headers`. The service-worker plugin leaves `_headers` out of its precache list, and mixes its bytes into the service worker's version hash. |
| `packages/server/src/index.ts` | `fetch` wraps every answer in `secured()`, except a WebSocket's 101. That includes the 500 from the catch. |
| `packages/server/src/e2e-sql.ts` | The e2e-only next-deploy service worker (`/api/e2e/sw.js`) copies the real `/sw.js` policy. Without it, it would get the API's `default-src 'none'` and couldn't fetch. |
| `packages/app/src/problems.ts` | Listens for `securitypolicyviolation` and reports it as an error of kind `csp`, through the existing error pipeline. |
| `e2e/helpers.ts` | New auto fixture `cspHolds`: any page console error that mentions "Content Security Policy" fails the test. |
| `e2e/areas.json` | `security-headers.ts` goes under `full`. It shapes every page's policy, and CI's `check` fails on a new, unplaced file under `packages/`. |
| `packages/server/test/security-headers.test.ts` (new) | Unit tests (below). |
| `docs/decisions/2026-12-17-security-headers.md` (new) | Decision note. |
| `docs/areas/ops.md` | New "Security headers" section: how it works and how to add a source. |

## Design calls

- **Two ways out, one source.** `wrangler.jsonc` runs the Worker first only for `/api/*` and `/admin/*`, so Cloudflare serves the app's
  HTML and files straight from `packages/app/dist` and the Worker never sees them. Cloudflare applies a `_headers` file in the assets
  folder to those files, but not to responses the Worker builds. So the build writes `_headers` from the module, and the Worker uses the
  same module's `secured()`. Running the Worker for every asset was rejected: it costs a Worker run on every file request.
- **Inline scripts by sha256, computed at build time** from the built HTML. `packages/app/index.html` has three inline scripts: the theme
  before first paint, the script-error listener, and the loading bar. Editing them needs no change to the policy. Nonces aren't possible
  on statically served files, and `'unsafe-inline'` for scripts was rejected.
- **No `'unsafe-eval'`**: the brief rules it out. **`'wasm-unsafe-eval'`** lets Stockfish (`/engine/stockfish-19-lite-single.*`) and
  Maia (onnxruntime-web, `/engine/maia/`) compile WebAssembly.
- **Inline styles allowed** (`style-src 'self' 'unsafe-inline'`). The app adds a `<style>` element at runtime (`packages/app/src/prefs.ts`
  `installBoardSkins`). `index.html` has an inline `<style>`. Markup strings carry `style=` attributes, and Playwright's `addStyleTag` is
  used in `e2e/home-layout.spec.ts`. A style can't run code. A `url()` in it is still limited by `img-src`, `font-src` and `connect-src`.
- **Sockets:** `connect-src 'self'` plus `wss://hunchess.com wss://www.hunchess.com`. WebKit bug 201591: Safari hasn't always counted a
  `wss:` socket to its own host as `'self'`. All four socket sites (`net.ts`, `squads.ts`, `duel.ts`) use `location.host`. Staging and
  local rely on `'self'`; Chromium and Firefox accept it.
- **Turnstile** (`packages/app/src/components/TurnstileCheck.tsx`, loaded only when the server has its keys):
  `https://challenges.cloudflare.com` in `script-src`, `frame-src` and `connect-src`, per Cloudflare's Turnstile CSP page.
- **Stripe:** nothing. Checkout is a top-level navigation to Stripe's own page, which CSP doesn't govern. `payment=()` is off because no
  Stripe.js or Payment Request runs on our page. **Google sign-in** is a GET navigation (`packages/app/src/account.ts:1248`), so
  `form-action 'self'` doesn't touch it.
- **Framing:** the app allows only itself (`frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`). The admins' `/sizes` page
  (`packages/app/src/sizes/SizesPage.tsx`) frames app screens from the same origin. API answers use `frame-ancestors 'none'` and `DENY`;
  the admin pages already had `DENY`.
- **Permissions-Policy** turns off camera, microphone, geolocation, payment, USB, serial, HID, MIDI and screen capture. Clipboard and
  share stay on: the invite buttons use them (`BossParty.tsx`, `Lobby.tsx`, `Home.tsx`). Vibration isn't under Permissions-Policy.
- **No HSTS `preload`**: joining the list is one-way and Eric's to choose. **No `upgrade-insecure-requests`**: everything is already
  same-origin HTTPS, and it would break the local HTTP e2e server.
- **Refusals are reported from the page** (the `securitypolicyviolation` event, sent through the existing `/api/problems`) rather than
  through a new public `report-uri` endpoint. That reuses the existing caps, grouping and /admin/ops view. Refusals inside a worker
  aren't seen this way.
- **Known cost, Eric's call:** Safari 15 doesn't know `'wasm-unsafe-eval'`, so under a CSP without `'unsafe-eval'` it won't compile
  WebAssembly. That means iOS 15, the last version for the iPhone 6s, 7 and first SE. The app's documented floor is already Safari 15.4
  (`docs/decisions/2026-12-06-town-stutter.md`); the device engines now need Safari 16. The alternative is `'unsafe-eval'`, which
  re-enables `eval()` for every browser. Not done.
- Decision file: `docs/decisions/2026-12-17-security-headers.md`.

## Where to look hardest

- **`secured()`, `packages/server/src/security-headers.ts:95`** (called at `packages/server/src/index.ts:136`). Things that must never
  happen, and what stops each:
  - *An admin page loses its nonce policy.* CSP and `X-Frame-Options` are set only when absent (`has()`). The test "an admin page keeps
    its own policy" covers it.
  - *A 101 socket answer is rebuilt.* `index.ts:136` skips `status === 101 || res.webSocket`.
  - *Immutable headers throw.* `Response.redirect` answers and responses fetched from ASSETS or a Durable Object have immutable headers,
    so `secured` always builds a new `Response(res.body, res)`. The redirect test covers it. Status, body, `Set-Cookie` and
    `Retry-After` survive (the 429 test).
  - *An app page served through the Worker gets the API's `default-src 'none'`.* That would mean a blank page. It happens only if an
    ASSETS response arrives without the build's policy. Locally, `wrangler dev` 4.175 does apply `_headers` to `env.ASSETS.fetch()`
    responses: curl of `/admin/nothing-here` returned the app policy and `SAMEORIGIN`. If production differs, only mistyped
    `/admin/<path>` URLs (the SPA fallback) are affected. No real screen lives under `/admin/`.
  - *Headers set twice.* `set()` replaces, never appends. One test checks a single `content-security-policy`.
- **The hashes, `packages/app/vite.config.ts:136-148` and `inlineScripts` at `security-headers.ts:82`.** The hashed text must be exactly
  what the browser hashes: the bytes between `<script>` and `</script>`, UTF-8. If they differ, those scripts are refused: the theme
  before first paint, the script-error listener and the loading bar.
  - Every e2e test catches it (`cspHolds`). Negative check: with one hash removed from `_headers`, `front-door.spec.ts:6` failed with
    "Executing inline script violates the following Content Security Policy directive…".
  - Hashing happens at `writeBundle`, after Vite has written the final HTML.
  - The `src` test is `(?:^|\s)src\s*=`, so a `data-src` attribute doesn't hide an inline script (tested).
- **The service worker** (`packages/app/sw-template.js`, unchanged). It stores pages with their headers (lines ~56-58 and ~237-239 copy
  `res.headers`), so a page it serves carries the policy built with it, and the hashes match its own scripts. Confirm nothing there
  rebuilds a page response without its headers. `_headers` is left out of the precache list: Cloudflare never serves it, so precaching
  it would 404.
- **`packages/server/src/e2e-sql.ts:47-56`.** The copied policy must be the real worker's, otherwise `town.spec.ts:182`'s next-deploy
  worker couldn't fetch. That test passes.
- **`packages/app/src/problems.ts:180-202`.** `refusedWhat` sends an address's origin and path only, never its query. Refusals from
  browser extensions are dropped only when their `sourceFile` is an extension URL (`captureError`'s existing filter). Others count as
  one `csp` kind per page, bounded by `OPS.client.maxErrorsPerPage` and grouped per hour on the server.
- **The policy text, `appCsp` at `security-headers.ts:38`.** Check that no source is wider than it needs to be, and nothing the game
  uses is missing. Sources found by reading: workers (`engine.ts`, `colosseum/floor-engine.ts`, `maia.ts`, `sound.ts`,
  `autochess/engine.ts`, the recluse-light worker), `URL.createObjectURL` (only the PGN download), `fetch`/`sendBeacon` (same origin),
  fonts (`/fonts`, the flags font under `/assets`), media (`/media`, `/music`, `/sounds`). Maia's onnxruntime has a blob-URL path for
  its proxy worker. It's unused with `proxy = false` and one thread (`packages/maia-worker/src/model.ts`), and `maia.spec.ts` passes.

## Tests

- `packages/server/test/security-headers.test.ts` (new, 10 tests) checks:
  - the HSTS value with no preload; nosniff; the referrer rule; the Permissions-Policy (off: camera, microphone, geolocation, payment;
    clipboard and share untouched);
  - the app policy: `'self'`, `'wasm-unsafe-eval'` and the hashes in `script-src`, never `'unsafe-eval'` or `'unsafe-inline'` there,
    the only outside script host is Turnstile, `object-src` and `base-uri` are `'none'`;
  - `connect-src`, `frame-src` and `frame-ancestors` exactly;
  - that `inlineScripts` finds inline scripts (case, whitespace, `data-src`) and skips external ones;
  - that the real `packages/app/index.html` has 3 inline scripts, all hashed into the file;
  - the `_headers` format: one `/*` rule with indented lines;
  - `secured` on a JSON answer, an admin page (keeps its nonce policy, nothing doubled), a redirect, a 429 with a cookie, and an ASSETS
    file (keeps the app policy).
- `e2e/helpers.ts` `cspHolds` (new auto fixture): every e2e test fails if the page logs a CSP refusal.
- Run locally under the policy (Chromium, the repo's config pointed at the container's browser; build `TOWN_DOUBLED=1 npm run build`):
  - phone: `solo`, `maia`, `shop`, `account`, `age-gate`, `sizes`, `boss-smoke` (every boss), `front-door`, `lobby-chat` and
    `boss-character`: 80 passed, 2 skipped (both desktop-only);
  - phone: `town.spec.ts:182` (the service worker across a deploy) and `problems.spec`: 6 passed;
  - desktop: `front-door`, `sizes` (the `/sizes` iframes), `solo`, `maia` (the online Maia raid) and `boss-character`: 10 passed, 8 skipped (phone-only tests, which passed on phone).
- Unit: the whole of `packages/server`, `packages/core` and `packages/app` (459 files, 7,050 tests) pass, and `npm run typecheck` is
  clean.
- **Not tested:**
  - Real Safari or iOS. The e2e runs Chromium, so the `wss:` naming and the Safari 15 cost come from documentation, not a device.
  - Turnstile. The e2e server has no Turnstile keys, so the check never shows.
  - Whether production Cloudflare applies `_headers` to `ASSETS.fetch()` responses the way local `wrangler dev` does.
  - Scripts Cloudflare may inject into pages if the zone has them on: Bot Fight Mode's JavaScript detections (inline) and Web
    Analytics' automatic beacon (`static.cloudflareinsights.com`). The policy would refuse both, and they'd show as `csp` errors.
    Nothing in the repo says they're on; helpers don't read the account.
  - Refusals inside a worker. `cspHolds` sees the page's console only; the engines are covered by playing real moves in
    `solo` and `maia`.
  - The `securitypolicyviolation` report itself has no e2e of its own.

## Try it

Once deployed, signed in through Access on hunchess.com:
1. Open https://hunchess.com and open DevTools. Under Network, select the document and check its response headers:
   `strict-transport-security`, `x-content-type-options`, `referrer-policy`, `permissions-policy`, `content-security-policy` (it starts
   `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-…'`) and `x-frame-options: SAMEORIGIN`.
2. Keep the Console open and play through: home, Chess Town, a solo boss battle (Stockfish), an admin's `?brain=maia` battle (Maia), the
   shop and a crate page, Sign in with email (with Turnstile's keys set, the check must show), and as an admin `/sizes` (the frames
   must draw). There must be no "Content Security Policy" errors.
3. Under Network, pick any `/api/...` request: `content-security-policy: default-src 'none'; frame-ancestors 'none'; …` and
   `x-frame-options: DENY`.
4. Open `/admin/ops`. The page's own nonce policy is unchanged, and it now also has HSTS and the rest. In its Errors list, a `csp` row
   means a player's browser refused something: its message names the rule and what was refused.
5. On an iPhone, open a boss battle and check the boss moves.

## Out of scope

- HSTS preload (Eric's choice). Trusted Types.
- Cross-origin isolation (COOP, COEP, CORP): the engines run single-threaded, and COEP would break Turnstile and outside links.
- A `report-uri` or `report-to` endpoint (the page-side report covers it).
- Any Cloudflare dashboard setting (Bot Fight Mode, Web Analytics, Transform Rules). A fallback for Safari 15.
- Tightening the admin pages' policy (unchanged). Changing what any screen loads.

## Update after CI (director, Dec 17)
CI's full run on c758ddbf failed 5 tests, all in the tests themselves, not the game: `e2e/boss-challenge.spec.ts` (Dash's intro waited
with a string predicate, which the page evaluates: refused as `'unsafe-eval'`) and `e2e/board-colors.spec.ts` (decoded a screenshot by
fetching a `data:` address: refused by `connect-src`). Fixed in a81bc81c: a function predicate keyed by moment, and a Blob built from
`atob`. Both specs pass locally. Worth checking: no game code fetches a `data:` address or evaluates strings (a grep of
`packages/app/src` found none).

## Neon round 1 (Dec 17, db4736726)
The one app page the Worker hands on (a path under /admin/ that isn't an admin page) gets its headers from the Worker (`appFile`, `packages/server/src/security-headers.ts:120`), hashed by the same `scriptHashes` the build uses, and is fetched without conditions so it is never a 304. It no longer relies on `_headers` being applied to `env.ASSETS.fetch()`. Tests: 10 → 18 unit tests; `e2e/front-door.spec.ts` gains one.
