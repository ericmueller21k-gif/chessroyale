## Report what a player typed, from their profile: the server's lines, the review page's Remove, an alert

Eric, Dec 3: "add a report button there with chat as an option". Brief `notes/briefs/chat-report-everywhere.md` (the chat review's items 1 and 7). Branch `claude/chat-report`. **Lane: full** (stored data, fair play, the server): **label `full-e2e`**.

### What changed for players and moderators
- **The Report sheet** has a new reason, "Something they typed in chat" (third, before "Something else"). It's greyed for a guest ("Sign in to report something a player typed in chat.") or a device marked too young ("Reporting chat is for accounts 13 and older.").
- **The report keeps the server's words, never the reporter's.** The server attaches the reported player's last 10 typed lines from the last 30 minutes (`FAIRPLAY.reports.typedLines`, `typedWindowMs`) still in memory: the global chat, the town square, and the match the profile was opened in (a lobby's lines that reached the reporter's channel, or a 1 v 1's). They're read only once the report passes its checks; no D1 write per chat line. None held saves `[]` ("No typed lines held" on the review page). It's counted apart from the other reasons, so a cheating report in the same match doesn't use it up.
- **Stored data:** D1 `reports.lines` (JSON, added through `COLUMNS`) and an index `reports_reason (reason, at)`. Kept and deleted as reports are; the reporter's download leaves the words out.
- **Review page:** each line with when and where it was said; a global chat line has **Remove** (`LiveHub.chatRemove`). The global chat's new `gone` list makes every open app drop it (a name reset's and a deleted account's lines now leave open apps too). The automated reviewer gets no words and can't clear a case with a chat report.
- **Alert:** when new chat reports come in, one quiet Discord line, "💬 **N chat reports waiting** for a moderator." with the review page's link, never the words; the morning digest repeats it while any wait. Waiting means no person's fair-play or chat decision on that player since the report.
- **Names:** every name that shows reaches Report through the profile: the global chat, match and lobby chat, the 50 v 50 standings (the full list; the phone's mini list opens it), lobby lists, the queue's pawns, 1 v 1, friends and the town. Fixed: the invite toast's name now opens the profile.
- **Promises:** Privacy now says "If someone reports your chat, the report keeps your recent messages and when you sent them, for a moderator to read." and "A chat report you made is in it without the other player's words." Terms: "To report a town square message, tap it. To report a player, or something they typed in another chat, tap their name and use Report on their profile." The internal handbook is regenerated. The players' Handbook still holds, so it's unchanged.
- Docs: `docs/areas/chat.md`, `docs/areas/fairplay.md`, `docs/fairplay-reviewer.md`, `docs/decisions/2026-12-03-chat-report.md`.

### Changed checks (old → new)
- `packages/server/test/town-chat.test.ts`, "Report on a line": `FAIRPLAY.reports.reasons` was the three old reasons → the four with "Something they typed in chat" (and the town's "Offensive chat" still isn't one).
- `packages/server/test/account-data.test.ts`, the pinned columns: `reports` gains `lines`.
- `e2e/town-chat.spec.ts`, "the privacy page and the terms…": the two old Privacy sentences → the two new ones above.
- None guards a rule in `docs/rules/eric.md`.
- Added: `packages/server/test/chat-report.test.ts` (9 tests: the global and town lines, a lobby's and a match's by team, a made-up line ignored, nothing held, who may, the window, Remove and `gone`), one test each in `duel-room.test.ts`, `alerts.test.ts` and the app's `global-chat.test.ts`, one expectation in `internal-handbook.test.ts`, and one test in `e2e/chat-mod.spec.ts` (Bo types in a private lobby; Ann reports him from his profile; the moderator's page shows his line "in match CODE").

### Tests
`npm run typecheck` is clean. Locally, vitest on packages/server, app and core passed (401 files, 6,067 tests), and `e2e/chat-mod.spec.ts` passed on phone. Stills are on branch `stills/chat-report` (the sheet, and the review page's row).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvxnc3SrFNa6nq1eqr
