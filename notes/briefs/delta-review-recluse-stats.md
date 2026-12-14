# Delta re-review: PR #1414, the Hidden Boss's measuring stick (Opus, xhigh, alone; full lane; read-only)

Branch `claude/recluse-stats`. The first review was of 23954ff6. Since then (`git diff 23954ff6..origin/claude/recluse-stats`):
- 7049a910: Eric's guest rule (Dec 14: nothing of a guest's is kept or carried). fightsMove is gone from recluse-stats.ts and
  accounts.ts. A recluse_fighters row is written only for signed-in accounts (the INSERT requires email or google_sub).
- 171ff411: the review's fixes. M1: FightStart.handed (bot id → person) is set in lobby.ts leaveMatch's phase 2 branch and read by
  fightRow's seatOf. L1: lobby-do.ts queueResults wraps building the row in try/catch (counted, logged). L2: "moves" at the cap either
  way; `left: !!this.r.wrapped` gives "left" for phase 2. N1: ops.md. N2: strengthLabel falls back to the raw JSON.

Check only the delta: is each fix right and complete, and did any of them break something? For example: other hand-over paths that
skip the handed map; a bot id reused across fights; `wrapped` set in other cases; the guest guard (a signed-in account with only one of
email or google_sub; an account that signs up mid-fight); the try/catch leaving rec state half-set. About 30 minutes, no fix loops.
Run `npx vitest run packages/server/test/recluse-stats.test.ts packages/server/test/recluse-online.test.ts` and the typecheck.
Report with send_message to "@parent": findings ranked, each with file:line, a concrete failure and the smallest fix, or say it's clean.
Push nothing. Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools, or read
auth/config files. Never touch the real database or the Cloudflare account. American English.
