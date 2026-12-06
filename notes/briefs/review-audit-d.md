# Independent review: PR #1295, audit job D (cosmetics from the server)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: wallet-backed items and fair play. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1295, branch `claude/audit-d-cosmetics`, head 410cc6a2.
Its brief: `notes/briefs/audit-job-d.md`; the audit items: `notes/audit-pass3-triage.md`, section D; the PR body `notes/pr-body-audit-d.md`.

## Look hardest at
1. **Coverage:** is there any other place a device-sent look, worn item, icon, emote or chat pack reaches other players (protocol hello
   and update messages, town, Squads, parties, lobbies, spectators, replays, results)? Grep for yourself; don't trust the PR's list.
2. **`wornLook` (locker.ts):** an admin's copies, a guest, no account, a failed read: never the device's claim; a held seat keeps its look.
3. **Each of the four places:** the read happens before the look is used, one read per join, no race where a later device `look`
   message overwrites the server's (item 4: the dropped message).
4. **Cost:** the D1 reads it adds per join, and anything on a hot path (reconnects, rejoin loops).
5. **Tests:** each fails on main and passes here.

## Output
Write `notes/review-audit-d.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER FIXES /
BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a short
report. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
