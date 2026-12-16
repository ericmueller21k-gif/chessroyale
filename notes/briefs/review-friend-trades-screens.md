# Quick review: friend trades screens (Opus, high; targeted lane, one pass; read-only)

Effort high: a new screen with logic (polling, badges, the confirm flow), but the item safety lives in the server, which was
reviewed twice in #1438.

Branch `claude/friend-trades-screens` (main merged in). Read the PR body (the PR number is in your first message),
docs/decisions/2026-12-16-friend-trades-screens.md and docs/areas/shop.md. The server (#1438) is merged and reviewed; look only at
this PR's diff against main (`git diff origin/main...HEAD`).

About 30 minutes, one pass, no fix loops. Focus on:
- **The flow:** can a player confirm something other than what "Check your trade" showed? Look at a change racing the confirm,
  a stale version on screen, the pulse missing a change, the other side editing while the sheet is open, and double taps on Confirm or Send gift.
- **Polling:** does it stop when the page closes, the app hides, or the trade ends? Look for timers or listeners that leak, and for load at
  `TRADES.pollMs` × open pages.
- **Who sees what:** while the switch is off, non-admins see no Trade, no badge and no Handbook or Terms lines. Admins only.
  Check what non-friends and blocked players see.
- **PAUSE_TRADES:** does every change route answer 503 while GETs still work? Is the page's line right?
- **Badges:** does the count clear once you open or end the trade? Can it go stale or negative?
- **Text:** game text follows docs/rules/writing.md and American English. Check the Terms and Handbook lines against what the server actually does.
- **Eric's rules** (docs/rules/eric.md): nothing hidden, nothing shifts; the key sizes. The stills are on branch stills/friend-trades, folder screens/.

Run only what you need: typecheck and `npx vitest run <files>`. Push nothing.
Report with send_message to "@parent": findings ranked High, Medium, Low and Nits, each with file:line, a concrete failure and the
smallest fix, or say plainly that it's clean. Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools beyond that report, or read auth/config files. Never touch the real database or the Cloudflare account. American English.
