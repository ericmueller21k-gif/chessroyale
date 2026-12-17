# Review: PR #1441, Scoresheets part 1, core rules and stored data (Opus, xhigh; full lane; read-only)

Branch `claude/scoresheets-core` (head fb29308d). Review `git diff origin/main...origin/claude/scoresheets-core`, about an hour. The design:
`notes/briefs/item-trackers.md` ("THE DESIGN NOW" and after) and `notes/briefs/scoresheets-build-1.md` on `claude/director-notes`; the
PR's decision note and `docs/areas/scoresheets.md` give the author's calls. Director's calls already made (don't re-argue): the pool and
lock count like anyone (no tell), only a ban takes counts back; a forge on a copy in an open trade is allowed (the trade fails at confirm).
Look hardest at:
- **Coins and items:** the forge buy (earned coins first, the ledger's new `forge` kind, the daily check's holdings, idempotency per
  request id, a retry landing the same tier, Belgium and PAUSE_SHOP), using a forge (once per forge, the guard on the copy as read, a
  forge spent with nothing etched, two uses racing), the crate roll (does the 25% roll change what a retried open lands on?).
- **Counting:** only the games that should count (private, party, tower, test, one-device, alone, banned never); nothing counted twice
  (a retried result write, a crowd pick, Squads), a ban's take-back exact and leaving opponents alone, the 90-day fold not losing counts.
- **Trades:** etchings travel with the copy; the 30-day forged wait and `no_trade` can't be slipped past (the move's own guard too).
- **forgeable()** and its exclusions; the slot rules (no duplicate, 4/3 max, the crate slot never replaced).
- **Stored data:** the migration on a full table, the account download and deletion, `TRACKERS.enabled` off really meaning admins only.
Run what you need (`npx vitest run <files>`; typecheck). Probes in your scratchpad; push nothing.
Report with send_message to "@parent": "can merge" or findings ranked High/Medium/Low/Nits with file:line, the failure and the smallest
fix. Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond that report, or
read auth/config files. Never touch the real database or the Cloudflare account. American English.
