# Review: closed accounts (#1154). Read-only. Opus, xhigh. About 45 minutes

Full lane: stored data, privacy, admin actions. `claude/payments-closed` (PR body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1154 --jq .body`;
brief `notes/briefs/payments-closed-accounts.md`; decision `docs/decisions/2026-12-02-closed-accounts.md`). Look hardest at: the 90-day
erase (the boundary minute vs Reopen's; a Reopen, a ban lift, a second run or press racing it; the `EraseBy` guard really refusing the whole
batch; `erasePerRun`; the schedule's error path); Download and Erase (admins only, this origin, logged, confirm text true; a banned account
keeps what fair play must keep while the ban stands: `docs/decisions/2026-11-30-legal-calls.md`); "seen as deleted" everywhere a player
sees another (profiles, friends, requests, invites, blocks, online, search, every ladder and its counts, 1 v 1 games, chat, match history,
Squads, the crowd, the town): any place missed; a Reopen bringing everything back; the new index; the privacy page matching the code.
Revert-probe the main guards. Typecheck and the touched tests only; no sims. ≤ one page `review.md` on orphan branch
`review/payments-closed` (must / should / nits, each with file:line and a failing case). Commits end only with
`Claude-Session: <your session URL>`. American English.
