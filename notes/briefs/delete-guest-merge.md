# Delete the guest merge (Opus, xhigh; full lane: sign-in and stored data)

Effort xhigh: sign-in and stored data, where a bug could lose a player's account data.

Eric, Dec 14: "We don't care about guest accounts... You don't need to worry about keeping guest shit on the books for anything." Since #1415
(merged 157a1b66; docs/decisions/2026-12-14-guests-bosses-only.md), where sign-in is set up (`signInRequired`, packages/server/src/api.ts:280:
Google or Resend keys) a guest has no users row or session, so a guest can never merge into an account. Only servers without sign-in set
up (local dev, e2e) still make guest rows. The merge code in `signInOnce` (packages/server/src/accounts.ts, the branch
`current && current.id !== owner.id && !current.email && !current.google_sub`) is now unreachable in production, along with the `*Moves` helpers it
calls: fairPlayMoves, chatModMoves, shopMoves, lockerMoves, tokenMoves, mergeMoves (ledger.ts), modeMoves, rankedMoves, towerMoves,
towerShopMoves, and their tests and fixtures.

Do:
1. Read docs/areas/accounts.md, docs/rules/eric.md and .claude/LESSONS.md. Run `node scripts/impact.mjs packages/server/src/accounts.ts`.
2. Delete the merge branch in signInOnce and every helper that only it uses (grep each before deleting; keep any with another caller, e.g.
   questDeletes is also used for account deletion). On a server with guest rows, signing in from a guest to an existing account now acts as
   if signed out: the browser gets the account's session, and the guest row is left alone (nothing moves). Signing up in place (a guest
   adding an email or Google with no account yet: the `current && !current[col]` branch) stays as it is.
3. Delete or rewrite the tests that only test the merge (unit and e2e). List each in the PR body: file, title, deleted or how changed.
   **Don't touch a guard test named in docs/rules/eric.md**; if one tests the merge, stop and report.
4. Update docs/areas/accounts.md (and any other area page that describes the merge) and add one decision note under 250 words.
5. `npm run typecheck`; the unit tests of the packages you touched; the e2e specs you changed, locally on phone (the pinned headless
   shell is missing: set `executablePath: "/opt/pw-browsers/chromium"` in a scratch copy of the config, never the repo's).
   `node scripts/impact.mjs --diff` before pushing.

Branch `claude/delete-guest-merge` from origin/main. Push work in progress at each real step; no force-push, no rebase, no empty commits.
Don't open the PR: put the body (under 40 lines: what changed, player-visible changes (none expected), changed checks old → new) in your report,
sent with send_message to "@parent". Commit messages end with the Claude-Session line only. American English.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to
"@parent", or read auth/config files. Never disable TLS verification.
