# Payments: closed accounts' last pieces (PR 10's open items). Opus, xhigh (stored data, privacy, admin; full lane). About 1.5 h

Branch `claude/payments-closed` from main (PRs 7, 9, 10 are merged). Read CLAUDE.md, `docs/areas/payments.md` ("Open items": "Still open
(the director's call; not in PR 10's brief)"), `docs/areas/accounts.md` (Delete account, Download my data), the privacy section in
`packages/app/src/screens/Legal.tsx`, and `docs/decisions/2026-11-17-payments-design.md` (closing: "data kept 90 days for a Reopen, then
erased"). Build, each with a test that fails without it:
1. **Erase a closed account once its 90 days pass** (`PAYMENTS.closed.keepDays`): the cron that runs other daily cleanups erases it
   exactly as "Delete account" does (reuse that path; kept sales rows anonymous as today), idempotent, in batches under D1's limits.
2. **Download and Erase for one closed or banned account**, buttons beside Reopen on the admin Payments tab's account page (and on fair
   play's case page for a banned account if that's where a person finds one): Download gives the same file "Download my data" gives
   (support emails it to the verified owner: say so in the confirm); Erase runs the same delete path at once (confirm first; logged in
   `payments_log`/the admin log with the admin; nothing hidden: greyed with why when it doesn't apply). A banned account's erase keeps
   what fair play must keep while the ban stands (the legal calls: a ban's record while it stands; check `docs/decisions/2026-11-30-legal-calls.md`).
3. **Others see a closed account as a deleted one** (the design's words): wherever another player sees a name or profile (profiles,
   friends, leaderboards, chat history, match history), a closed account shows as a deleted account does today. Reuse the deleted
   account's display path.
4. The privacy section and payments.md match (closed: 90 days, then erased; how to ask for a closed or banned account's data).
Typecheck + the touched packages' tests; one e2e check in an existing spec for (3) if a deleted account's look is already e2e-tested.
Decision note `docs/decisions/2026-12-02-closed-accounts.md` (calls, five lines each). Push at each real step; `notes/pr-body.md` (lane:
full; checks changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
