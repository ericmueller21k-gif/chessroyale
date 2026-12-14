# Independent review: PR #1415, guests play only the bosses (Opus, xhigh, alone; full lane; read-only)

Branch `claude/guest-lockdown` (head e7ce357b), on main d693393a. Read the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1415
--jq .body`), docs/decisions/2026-12-14-guests-bosses-only.md and docs/areas/accounts.md. Eric's rule (Dec 14): guests may only play
solo boss battles (the first 3), for a 15-minute trial counted on the device; nothing stored or spent on our servers for a guest;
nothing carried to an account; the end screen wiped to "Sign in to see your results."

Review for correctness and security bugs, about 45 to 60 minutes, without fix loops or fuzz marathons. Focus on:
- **The guest gate** (`guest-gate.ts`, core `guestMayCall`): every `/api/*` route and WebSocket upgrade a session-less request can reach.
  Anything it lets through that writes to D1, calls the engine server, spends a paid service (email sends, Turnstile, Stripe) or opens
  a Durable Object. Path tricks (trailing slash, case, `..`, query strings, encoded characters, HEAD and OPTIONS). The admin and Stripe
  exceptions: still guarded by their own checks?
- **Sign-in and sign-up still work end to end:** the email code, Google, the age gate, Turnstile, a banned person (eric.md "A ban means
  you can't sign in"), sign out everywhere. No route a person needs before they have a session is refused.
- **Old guest sessions** (users rows and cookies made before this ships): what they get now; nothing breaks for them or leaks.
- **No carry-over:** the `joining` path; nothing of a guest reaches an account. Dropping `guest_crowd`: safe in `ensureSchema` (the
  fingerprint, a running instance).
- **The app:** the fetch guard; the trial counted on the device (mid-battle; a reload; a second tab); the end screen wiped (no result,
  standings, rewards or review leak to a guest); every locked item greyed in place and opening the prompt (eric.md: nothing hidden).
- **Where sign-in isn't set up** (local, e2e, staging): unchanged.
- The privacy and terms pages say what the code does.

Run the tests you need (`npx vitest run <files>`; typecheck). Write probes as small tests in your scratchpad; push nothing.
Report with send_message to "@parent": findings ranked High, Medium, Low and Nits, each with file:line, a concrete failure and the
smallest fix, or say plainly it's clean. Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools, or read auth/config files. Never touch the real database or the Cloudflare account. American English.
