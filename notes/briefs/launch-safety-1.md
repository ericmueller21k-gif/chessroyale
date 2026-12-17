# Launch safety, part 1: an admin trade reversal and a throwaway-email block (Opus, xhigh; full lane)

Branch `claude/launch-safety-1` from main. Eric (Dec 17) wants the "boring" launch work done now. Two jobs, one PR. Read CLAUDE.md, the
area pages `docs/areas/shop.md` (trades, "Reversing a trade"), `docs/areas/accounts.md`, `docs/areas/ops.md`, and run
`node scripts/impact.mjs <files>` before starting and `--diff` before pushing. About two hours.

1. **Reverse a trade (admin).** The Handbook and the terms promise we can put a trade's items back and ban the taker; there's no tool.
   Build it where admins already act (the admin page that lists trades or accounts; pick the existing one and say which): one trade by id,
   a preview of what moves back (items, their etchings, coins if any), then Reverse. Every move goes through the ledger (`ledger.ts` ops,
   one op, idempotent per request id), so the daily ledger check stays clean. Items a side has since traded on, sold, forged or deleted:
   decide the rule (refuse with the reason, or return what's still held), write it down, test it. Banning stays its own button (fair
   play's existing ban); the reversal only links to it. Logged in the admin log with who and why. Unit tests (the ledger stays balanced,
   twice is once, partial cases) and one e2e step on an existing trades spec.
2. **Block throwaway email domains at sign-up.** A maintained public list (pick a permissively licensed one; record the license) bundled as
   data, checked at email sign-in for a NEW account only (existing accounts on such a domain keep working). The refusal's line follows
   `docs/rules/writing.md`. A unit test; one e2e step if a sign-in spec covers email codes. Keep the list's size small on the Worker.

Rules you must keep: `docs/rules/eric.md` (Accounts and fair play; Writing). Nothing in Eric's Cloudflare account is changed (no new
secrets, no dashboard changes). Stored data: no schema change unless the reversal needs one; if it does, say so first in the report.

Push work in progress at each real step. Don't open a PR; report with send_message to "@parent" when pushed, with a PR body (≤40 lines,
not committed): what changed, player-visible, changed checks old → new. Helpers never list processes, inspect /proc or the environment,
print env vars, call session/agent tools beyond the report, or read auth/config files. Never touch the real database or the Cloudflare
account. Never force-push. American English; commit messages end with the `Claude-Session:` line only.
