# Review: PR #1389, the 1 v 1 start (branch claude/duel-start, head d059ec6a)

Opus, effort high, read-only (no pushes to claude/duel-start; about 30 minutes). An independent review: read the code, not the author's
conclusions. Read CLAUDE.md, docs/areas/ranked.md ("the vote", "the start") and docs/areas/chat.md first.

Diff: `git diff origin/main...origin/claude/duel-start`. Look for real bugs only, ranked by severity:
1. Timing: `RANKED_1V1.countdownMs` and `duelStartsAt` (close + overlayMs + countdownMs). Does every 1 v 1 (ranked, bot game, town bot,
   residents, test ladder, Weekly Cup) start White's first-move window at that moment on the server and the client alike? Clock skew, a
   reconnect or a late join during the flash or countdown, a tab in the background: does anyone lose first-move time or get a move in early?
   Abort during the countdown counts as a dodge, never a leave or a loss; no RP or marks are double-charged.
2. The lines: they go through MatchChat's relay with its limits, mutes, bans, opt-in and chat-off rules. Can a muted, banned, guest or
   too-young player's line reach the other side through the new path? Can a free-text line ride it? A stored pick list longer than 7
   reads as its first 7; the server refuses an 8th.
3. Cleanup: the buttons, bubbles and pawns go when play starts, on both screens, with no leftover timers or listeners (StrictMode, a
   rematch, leaving mid-countdown).
4. Anything else that could break a match or lose a player's data.

Write findings to `notes/review-duel-start.md` on claude/director-notes (pull, write, push): each with file:line, the failure scenario
and a suggested fix, or "no findings". Then tell the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
