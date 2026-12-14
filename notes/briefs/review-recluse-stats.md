# Independent review: PR #1414, the Hidden Boss's measuring stick (Opus, xhigh, alone; full lane; read-only)

Branch `claude/recluse-stats` (head 23954ff6), on main d693393a. Read the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1414
--jq .body`), docs/decisions/2026-12-14-recluse-stats.md and docs/areas/accounts.md, ops.md, bosses.md ("His measuring stick").

Review for correctness bugs, about 30 to 60 minutes, without fix loops or fuzz marathons. Focus on:
- **Stored data:** the schema in `SCHEMA` / `ensureSchema` (fingerprint, idempotent, indexes match the queries); the keyed write (a retry
  or a Durable Object restart never doubles a row; a row is never written for a fight that didn't happen); the drop after
  `MATCH_SAVE.strictMinutes`; D1 batch limits.
- **Account data:** deleting an account removes its `recluse_fighters` rows and nothing personal stays in `recluse_fights` (no names, no
  ids in its JSON); the data download; the guest-to-account merge (`fightsMove`): no rows lost, none moved to the wrong account, safe when
  both have a row in the same fight.
- **The record's truth:** the start rating, the forms beaten, the boards and hearts, and the outcome match what happened in every path:
  a leave, a reconnect, a fight that ends in phase 1, the tower, a party, a raid and the 50 v 50 final. Test fights are always marked
  (each test switch, an admin's 🏆 or trigger, practice seats, room test bots) and stay out of the totals.
- **The admin page:** only admins reach it; the SQL's sums and rates (bands, empty bands, division by zero); `?fights=N` bounded; cost
  (rows read per view).
- **Lobby state:** `LobbyRecord.recluseFight` survives save and restore; no extra work or size on fights that aren't his.

Run the tests you need (`npx vitest run <files>`; typecheck). Write probes as small tests in your scratchpad; don't push.
Report with send_message to "@parent": findings ranked High, Medium, Low and Nits, each with file:line, a concrete failure and the
smallest fix (and the probe). Say plainly if it's clean. Helpers never list processes, inspect /proc or the environment, print env vars,
call session/agent tools, or read auth/config files. Never touch the real database or the Cloudflare account. American English.
