# Brief: independent review of PR #1587 (the Abominable Snowman's side quest), read-only

Full lane: it spends boss tokens from an account (the ledger), grants crates (the golden present), adds two D1 tables, adds a server-
refereed match with one 3-minute clock, and generalizes Santa's refereed match (`santa-match.ts` -> `RefereedMatch`/`PrizeKind`).
Branch `claude/snowman-quest` (head 3c701716d or later), diff against origin/main. Read the PR body (gh api repos/ericmueller21k-gif/chessroyale/pulls/1587),
`docs/areas/snowman-quest.md`, the notes `docs/decisions/2026-12-21-snowman-*.md`, `docs/areas/santa-match.md`, `docs/areas/fairplay.md`,
CLAUDE.md.

**Look for real bugs, in this order:** money and the ledger (can the wall's 5 tokens be spent twice, spent short, spent from someone
else, or the present granted twice or without a refereed clean win; races between two taps or two devices; a replay); the server's clock
(can a match outlive 3:00, can a time-out be avoided by reconnecting, reloading or a late move; does the God King's strike or any pause
stop it); Santa's match unchanged by the refactor (his limits, prize and holds); fair play (a device fallback never wins anything; holds
and release); stored data (the new tables in account-data download and delete, pruning, no PII); the e2e and unit tests prove what they
claim. Then smaller: player-facing words (docs/rules/writing.md, American English), the boss kit and banners rules.

**Do not** change code, push, or open anything. You may run the unit tests and typecheck locally to confirm a finding. Never list
processes, inspect /proc or the environment, print env vars, read auth/config files, or call session/agent tools other than the final
report. Effort: xhigh. Budget about 45 minutes.

**Report** with send_message to session_id "@parent": findings ranked (blocker / should fix / nit), each with file:line, a concrete failure
scenario, and a suggested fix; say plainly if you found no blockers.
