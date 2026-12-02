# Review: guests limited + email choices (PR for branch claude/guest-limits). Read-only. Opus, xhigh. About 45 minutes

Full lane (stored data, sign-in, access rules). Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/accounts.md`, `hub.md`, the brief
`notes/briefs/guest-limits.md` (branch `claude/director-notes`), the PR body (find it with `gh api "repos/ericmueller21k-gif/chessroyale/
pulls?head=ericmueller21k-gif:claude/guest-limits"`), then `git diff origin/main...origin/claude/guest-limits`.
1. **Every lock holds on the server**, not only in the app: ranked queues, Squads, the shop and locker writes, the town, the Tower, a
   locked boss's result, the 50 v 50 daily cap (per device and guest, the XP day; two tabs at once; a leave before the start gives it
   back; clearing cookies or a new guest on the same device). Can a guest get around any of them?
2. **Signed-in players never hit a guest lock**, including a guest who signs in mid-session, and a guest's merge into an account works
   as before.
3. **Stored data:** `guest_crowd`, `users.email_updates`, `email_offers`: safe migration, re-runnable, erased with the account and in the
   download, the purge.
4. **Email choices:** stored right for code, Google and PATCH sign-ups; the privacy and terms lines true and plain; the legal note sound.
5. **Nothing hidden, nothing shifts:** locked things greyed in place with the prompt, never removed; the prompt shows when briefed and no
   more often.
Each finding: severity, file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to orphan branch `review/guest-limits`.
Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`. American English.
