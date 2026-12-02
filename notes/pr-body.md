## Auto Chess's first load: a flake on main, and a blank screen for players on a slow connection

**Lane:** light (test wait plus a one-line screen condition). Targeted e2e: `autochess.spec.ts`, `autochess-board.spec.ts`.

### The cause
On main c6e216d9 (run 46812758307), `autochess-board.spec.ts:559` [phone] failed once on an empty page: `<main>` with nothing in it, `.ac-root` missing after 5 s. Its retry drew in 1.5 s. The screen's first draw waits on two answers from our server: its lazy chunk (`lazyGroup`) and `/api/auth/config`, because `AutoChessScreen` shows a blank splash until the config says whether the address's test switches apply. On a busy CI shard (two workers sharing one `wrangler dev`, which logged broken pipes in that run) one of these took more than 5 s. Every Auto Chess spec opened the page with a bare `page.goto` and gave the first draw only expect's default 5 s. No shared wait existed.

### The fix
- **Specs:** a new `openAutoChess(page, url)` in `e2e/autochess-helpers.ts` opens the page and waits for `.ac-root` up to `FRONT_DOOR.accountTimeoutMs` (20 s). That is the app's own limit for the config request, after which it draws anyway. All 72 Auto Chess opens in the two specs use it. The checks after it are unchanged.
- **App:** `AutoChessScreen` waits on the sign-in options only when the address has a query. A player's plain `/autochess` has no switch to read, so it draws at once instead of showing a blank screen until `/api/auth/config` answers.
- The decision note is `docs/decisions/2026-12-02-autochess-first-load.md`. The area page (`docs/areas/autochess.md`, Rules) now has a rule: open Auto Chess through `openAutoChess`.

### Player-visible changes
On a slow connection, `/autochess` without test switches no longer sits on a blank screen while it waits for the sign-in options.

### Checks changed (old → new)
- Every Auto Chess spec's first wait: up to 5 s for `.ac-root` → `.ac-root` attached within 20 s (`openAutoChess`), then the same checks as before. No check was removed.

### Run locally
- `autochess-board.spec.ts:559` [phone] ×5: 5 passed.
- `autochess.spec.ts` + `autochess-board.spec.ts` [phone], once: see the PR's e2e run (local result in the report).
- `npm run typecheck` passes.
