# Review: PR #1376, the ranked 1 v 1 test ladder (security and correctness). Read-only.

Effort xhigh (accounts, ranked, fair play, the server: full lane). Opus. About 45-60 minutes; no fuzz marathons.

The PR: branch `claude/test-ladder` (head 46921f4b), body `notes/pr-body-test-ladder.md` on claude/director-notes, the brief it was
built from `notes/briefs/test-ladder.md`. Review `git diff origin/main...origin/claude/test-ladder`.

Look for real problems, each with file:line, the scenario, and how sure you are:
1. **The gate** (`packages/server/src/test-ladder.ts`, `testLadderOn`; the routes in `index.ts`): can anyone but an admin with the switch
   on get a bot game, Win/Lose, the reset, or turn the switch on (a non-admin, an admin's stale session, another account's id, a
   cross-origin request, a forged protocol message from the bot's side or a spectator)? Note: the body lists `GET
   /api/admin/test-ladder/reset`: does a GET change state (a link or image could trigger it)? It must be a POST with the same checks.
2. **Others' data:** can a test-ladder game move any real player's rank, rating, record, fair-play state, leaderboard place or counts?
   Is the account kept out of every public list (1 v 1 ladder, mode ladders, counts, places, the profile)? Do the stored games stay out
   of fair play's reads and the device judging queue?
3. **Ranked's normal path unchanged:** with the switch off (every real player), does queueing, seating, matching, recording and the end
   screen behave exactly as on main? Look for a branch that leaks into real games (e.g. the bot seated against a real player, a real
   player's game marked test).
4. **Stored data:** the two new columns (the added-columns list): safe on the live D1 (defaults, nulls for old rows), and reset/off can't
   touch another account's rows.
5. No email or account id in the repo; logs carry the account id only; no secret printed.

Don't edit, commit or push code. Write findings to `notes/review-test-ladder.md` on claude/director-notes (at most 40 lines; "no
findings" is a fine result), then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. Read
notes/briefs/rules-common.md first. Commit messages end only with your Claude-Session line. American English.
