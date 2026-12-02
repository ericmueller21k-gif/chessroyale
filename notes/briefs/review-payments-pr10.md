# Review: payments PR 10, the admins' Payments tab (#1151). Read-only. Opus, xhigh. About 45 minutes

Full lane: money, admin actions, a new stored table (`payments_log`), the Worker's routing (every `/admin/*` now reaches the Worker).
The PR is built on PR 9 (#1142, not merged yet); PR 10's own commits start after `34ec1476`
(`git diff 34ec1476..origin/claude/payments-pr10` minus the merge of payments-pr9). Spec: `docs/decisions/2026-11-17-payments-design.md`
section 5 and call 4; the PR's own calls: `docs/decisions/2026-12-02-payments-admin.md`. Body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1151 --jq .body`.
Look hardest at: only admins reach the page and its POSTs (the reviewer's token, a player, no session, another origin, a GET doing a
write); every action idempotent under two presses at once (D1 batches, not read-then-write); Refund everything's count toward the hold
and its money (each purchase once, spent coins, a charged-back purchase left alone, a deleted account); Reopen's 90 days and what a
reopened account can do; the routing change (does any `/admin/*` or other path now reach the Worker that shouldn't, or stop being served);
the log's privacy (download shows no admin; deletion keeps only the day); stored data (schema, migrations, the pinned columns); nothing
hidden (greyed with why). Revert-probe the main guards. Typecheck and the touched tests only; no sims.
≤ one page `review.md` on orphan branch `review/payments-pr10` (must-fix / should-fix / nits, each with file:line and a failing case).
Don't change the PR branch. Commits end only with `Claude-Session: <your session URL>`. American English.
