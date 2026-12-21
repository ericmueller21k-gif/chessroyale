# Brief: #1522's review fixes (dungeon save, Dec 21)

Fresh fix helper. Opus, effort xhigh (stored data: which account a run lands in, and losing a player's run). Full lane. Branch
`claude/dungeon-save` (PR #1522, head bca59332); push to it, never force-push. The review: notes/review-dungeon-save.md on
claude/director-notes: read it whole. Read `notes/briefs/rules-common.md` (every rule holds).

Do:
- **S1 (a run can be lost):** no move is played until the server has answered the first GET or a bounded wait has passed. If the server
  couldn't answer this visit, send nothing this visit. Use a base stamp (the server's savedAt the device last agreed with) if that's the
  clean fix. Whatever the player sees while waiting stays in its box (Nothing hidden, nothing shifts); a short wait needs no new text.
- **S2 (the wrong account):** tie the device's run to the account (store the account id with it). A run of another account or a guest's
  is never sent and never shown to the next account. Add `hunchess.tokenMaze.` to Delete account's device sweep (and fix the wider
  `hunchess.` miss if it's the same few lines; else list it).
- **Nits:** do 1 (stamps keep rising across loads), 2 (visibilitychange to hidden counts as leaving), 3 (a small POST rate limit in
  the dungeon route, the house way), 4 (the policy's list names the way you've walked; writing.md), 6 (don't resend an unchanged run),
  7, 8 (test what the screen does). Do 5 if it's a few lines, else list it.
- Tests for S1 and S2 that fail before the fix and pass after (unit; one e2e check each if they fit the existing dungeon-save spec).

Prove: typecheck, the touched unit tests, the touched e2e tests locally (1-3), `node scripts/impact.mjs --diff`. Push and wait for CI
(full-e2e) to go green. Update notes/pr-body-dungeon-save.md on claude/director-notes with a "Review fixes" section and checks old → new.
Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you fixed, what's left, the CI result. A delta
review follows (not yours). About an hour.
