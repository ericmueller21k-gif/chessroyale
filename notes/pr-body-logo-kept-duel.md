A 1 v 1 kept to go back into never holds the logo

**What the player saw:** the app closed in a 1 v 1, then opened at its front page more than 2 minutes later, offline or with our server not
answering: the logo for good. No way home, and no games against bots.

**What they see now:** home, as soon as on a phone with no game kept (at once offline, after the splash's 4 seconds with a silent server). If
the account comes late, they go back into the 1 v 1 only while home is showing and nothing has been started. Otherwise nothing moves, and the
game stays kept for the next opening. Within 2 minutes the waiting page shows as before, with its own Home.

**Cause:** `rejoining` (App.tsx) ended only once a profile arrived. It now also ends when the account's load has failed or been given up on.
No new timer.

**The other ways back:** a 50 v 50's or a raid's seat, and Squads, ask the server with a 5 second limit and never wait for the account.
Squads with no answer opens its queue page, with Exit, as before.

**Tests** (`e2e/back-into-match.spec.ts`, one new test)
- Red before: a kept 1 v 1 with `/api` blocked reaches home within 10 seconds. The same with `/api` never answering, and for a 50 v 50's seat.
- The account coming late: back into the game from home; not once a boss battle or Settings is open (red without that check).
- Back into a match, the front door and the 1 v 1's two specs pass locally, phone and computer.

**Changed checks (old → new):** none; one test added. A lesson is in `.claude/LESSONS.md`.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUncX2MrXkdj2Ninx
